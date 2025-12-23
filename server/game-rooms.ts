import { WebSocket } from 'ws';
import { nanoid } from 'nanoid';
import { createClient } from 'redis';

export interface GameRoom {
  id: string;
  player1Id: string; // First player who created/joined
  player2Id?: string; // Second player who joined
  createdAt: Date;
  lastActivePlayer?: string; // Track which player was last active for reconnection
}

interface PlayerSocketMap {
  [playerNumber: number]: WebSocket;
}

// Word list for generating memorable room codes
const WORDS = [
  'KNIGHT', 'BISHOP', 'ROOK', 'QUEEN', 'KING', 'PAWN', 'CASTLE', 'CHECK',
  'MATE', 'DRAGON', 'CROWN', 'SWORD', 'SHIELD', 'THRONE', 'GLORY', 'VICTORY',
  'HONOR', 'BRAVE', 'NOBLE', 'ROYAL', 'POWER', 'MAGIC', 'STORM', 'FIRE',
  'STEEL', 'GOLD', 'SILVER', 'DIAMOND', 'RUBY', 'EMERALD', 'TIGER', 'LION',
  'EAGLE', 'HAWK', 'WOLF', 'BEAR', 'THUNDER', 'LIGHTNING', 'ARROW', 'BLADE'
];

class GameRoomManager {
  private localSockets: Map<string, { hostSocket?: WebSocket; guestSocket?: WebSocket }> = new Map();
  private playerSockets: Map<string, PlayerSocketMap> = new Map(); // Track by player number
  private disconnectedHosts: Map<string, { timeout: NodeJS.Timeout; hostId: string }> = new Map();
  private redisClient: ReturnType<typeof createClient> | null = null;
  private redisSubscriber: ReturnType<typeof createClient> | null = null;
  private cleanupInterval: NodeJS.Timeout;
  private isRedisConnected = false;

  constructor() {
    this.initRedis();

    // Clean up empty rooms older than 10 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanupOldRooms();
    }, 60 * 1000);
  }

  private async initRedis() {
    try {
      // Use Replit's Redis URL if available, otherwise fallback to local memory
      const redisUrl = process.env.REDIS_URL;

      if (redisUrl) {
        console.log('🔴 Initializing Redis for autoscale support...');
        this.redisClient = createClient({ url: redisUrl });
        this.redisSubscriber = createClient({ url: redisUrl });

        this.redisClient.on('error', (err) => console.error('Redis Client Error:', err));
        this.redisSubscriber.on('error', (err) => console.error('Redis Subscriber Error:', err));

        await this.redisClient.connect();
        await this.redisSubscriber.connect();

        this.isRedisConnected = true;
        console.log('✅ Redis connected - autoscale ready');

        // Subscribe to room messages
        await this.redisSubscriber.subscribe('room-messages', (message) => {
          this.handleRedisMessage(message);
        });
      } else {
        console.log('⚠️  No Redis URL found - using in-memory storage (single instance only)');
      }
    } catch (error) {
      console.error('❌ Redis connection failed, falling back to in-memory:', error);
      this.isRedisConnected = false;
    }
  }

  private async handleRedisMessage(message: string) {
    try {
      const data = JSON.parse(message);
      const { roomId, type, payload, senderId } = data;

      // Don't process our own messages
      if (senderId === process.env.REPL_ID) return;

      const localSockets = this.localSockets.get(roomId);
      if (!localSockets) return;

      const msg = JSON.stringify(payload);

      if (type === 'to_host' && localSockets.hostSocket?.readyState === WebSocket.OPEN) {
        localSockets.hostSocket.send(msg);
        console.log(`📨 [Redis] Forwarded to host in room ${roomId}`);
      } else if (type === 'to_guest' && localSockets.guestSocket?.readyState === WebSocket.OPEN) {
        localSockets.guestSocket.send(msg);
        console.log(`📨 [Redis] Forwarded to guest in room ${roomId}`);
      }
    } catch (error) {
      console.error('Error handling Redis message:', error);
    }
  }

  private async cleanupOldRooms() {
    if (!this.isRedisConnected || !this.redisClient) return;

    try {
      const keys = await this.redisClient.keys('room:*');
      const tenMinutesAgo = Date.now() - 10 * 60 * 1000;

      for (const key of keys) {
        const roomData = await this.redisClient.get(key);
        if (roomData) {
          const room: GameRoom = JSON.parse(roomData);
          if (!room.guestId && new Date(room.createdAt).getTime() < tenMinutesAgo) {
            await this.redisClient.del(key);
            console.log(`🧹 Cleaned up empty room: ${room.id}`);
          }
        }
      }
    } catch (error) {
      console.error('Error cleaning up rooms:', error);
    }
  }

  async reconnectPlayer(roomId: string, playerSocket: WebSocket, isPlayer1: boolean): Promise<{ success: boolean; error?: string; hasOtherPlayer?: boolean }> {
    console.log(`🔄 [Reconnect] Player ${isPlayer1 ? '1' : '2'} attempting to reconnect to room: ${roomId}`);

    // Check if room exists in Redis
    let room: GameRoom | null = null;
    if (this.isRedisConnected && this.redisClient) {
      const roomData = await this.redisClient.get(`room:${roomId}`);
      if (roomData) {
        room = JSON.parse(roomData);
      }
    }

    if (!room) {
      console.log(`❌ [Reconnect] Room not found: ${roomId}`);
      return { success: false, error: 'Room not found' };
    }

    // Check if there's a disconnected host for this room
    const disconnectedHost = this.disconnectedHosts.get(roomId);
    if (disconnectedHost) {
      clearTimeout(disconnectedHost.timeout);
      this.disconnectedHosts.delete(roomId);
    }

    // Restore socket based on player number
    const sockets = this.localSockets.get(roomId) || {};
    if (isPlayer1) {
      sockets.hostSocket = playerSocket;
    } else {
      sockets.guestSocket = playerSocket;
    }
    this.localSockets.set(roomId, sockets);

    const hasOtherPlayer = isPlayer1 
      ? (!!room.player2Id && !!sockets.guestSocket)
      : (!!sockets.hostSocket);

    // Notify other player that opponent reconnected
    const otherSocket = isPlayer1 ? sockets.guestSocket : sockets.hostSocket;
    if (otherSocket?.readyState === WebSocket.OPEN) {
      otherSocket.send(JSON.stringify({ type: 'opponent_reconnected' }));
      console.log(`📢 [Reconnect] Notified other player that opponent reconnected`);
    }

    // Also notify via Redis for cross-instance
    if (this.isRedisConnected && this.redisClient) {
      await this.redisClient.publish('room-messages', JSON.stringify({
        roomId,
        type: isPlayer1 ? 'to_guest' : 'to_host',
        payload: { type: 'opponent_reconnected' },
        senderId: process.env.REPL_ID || 'unknown'
      }));
    }

    console.log(`✅ [Reconnect] Player ${isPlayer1 ? '1' : '2'} successfully reconnected to room: ${roomId}, other player present: ${hasOtherPlayer}`);
    return { success: true, hasOtherPlayer };
  }

  async createRoom(player1Socket: WebSocket): Promise<string> {
    let roomId: string;
    let attempts = 0;

    do {
      const word = WORDS[Math.floor(Math.random() * WORDS.length)];
      const num = Math.floor(Math.random() * 100).toString().padStart(2, '0');
      roomId = `${word}${num}`;
      attempts++;

      if (attempts > 1000) {
        roomId = nanoid(8).toUpperCase();
        break;
      }
    } while (this.isRedisConnected && this.redisClient && await this.redisClient.exists(`room:${roomId}`));

    const player1Id = nanoid();
    const room: GameRoom = {
      id: roomId,
      player1Id,
      createdAt: new Date(),
      lastActivePlayer: player1Id
    };

    // Store in Redis if available
    if (this.isRedisConnected && this.redisClient) {
      await this.redisClient.set(`room:${roomId}`, JSON.stringify(room), { EX: 3600 }); // 1 hour expiry
      console.log(`🏠 [Redis] Room created: ${roomId}`);
    }

    // Store local socket reference - player1 is "host" for initial setup
    this.localSockets.set(roomId, { hostSocket: player1Socket });
    console.log(`🔌 [Local] Player 1 socket registered for room: ${roomId}`);

    return roomId;
  }

  registerPlayerSocket(roomId: string, playerNumber: number, socket: WebSocket) {
    if (!this.playerSockets.has(roomId)) {
      this.playerSockets.set(roomId, {});
    }
    const room = this.playerSockets.get(roomId)!;
    room[playerNumber] = socket;
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`🔌 [Socket Map] Registered Player ${playerNumber} socket for room ${roomId}`);
    console.log(`   Socket ready state: ${socket.readyState}`);
    console.log(`   Total players in room: ${Object.keys(room).length}`);
    console.log(`   Players registered: ${Object.keys(room).join(', ')}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  }

  getPlayerSocket(roomId: string, playerNumber: number): WebSocket | undefined {
    const room = this.playerSockets.get(roomId);
    return room ? room[playerNumber] : undefined;
  }

  async createRoomWithBothPlayers(player1Socket: WebSocket, player2Socket: WebSocket): Promise<string> {
    let roomId: string;
    let attempts = 0;

    do {
      const word = WORDS[Math.floor(Math.random() * WORDS.length)];
      const num = Math.floor(Math.random() * 100).toString().padStart(2, '0');
      roomId = `${word}${num}`;
      attempts++;

      if (attempts > 1000) {
        roomId = nanoid(8).toUpperCase();
        break;
      }
    } while (this.isRedisConnected && this.redisClient && await this.redisClient.exists(`room:${roomId}`));

    const player1Id = nanoid();
    const player2Id = nanoid();
    
    const room: GameRoom = {
      id: roomId,
      player1Id,
      player2Id,
      createdAt: new Date(),
      lastActivePlayer: player1Id
    };

    // Store in Redis if available
    if (this.isRedisConnected && this.redisClient) {
      await this.redisClient.set(`room:${roomId}`, JSON.stringify(room), { EX: 3600 });
      console.log(`🏠 [Redis] Room created with both players: ${roomId}`);
    }

    // Store both sockets immediately
    this.localSockets.set(roomId, { 
      hostSocket: player1Socket,
      guestSocket: player2Socket
    });
    
    // Also register by player number
    this.registerPlayerSocket(roomId, 1, player1Socket);
    this.registerPlayerSocket(roomId, 2, player2Socket);
    
    console.log(`🔌 [Local] Both players registered for room: ${roomId}`);

    return roomId;
  }

  async joinRoom(roomId: string, guestSocket: WebSocket): Promise<{ success: boolean; error?: string }> {
    console.log(`🚪 [Join Request] Room: ${roomId}, Instance: ${process.env.REPL_ID || 'unknown'}`);

    let room: GameRoom | null = null;

    // Try to get room from Redis
    if (this.isRedisConnected && this.redisClient) {
      const roomData = await this.redisClient.get(`room:${roomId}`);
      if (roomData) {
        room = JSON.parse(roomData);
        console.log(`✅ [Redis] Room found: ${roomId}`);
      } else {
        console.log(`❌ [Redis] Room not found: ${roomId}`);
        return { success: false, error: 'Room not found' };
      }
    } else {
      // Fallback to local storage
      const localSockets = this.localSockets.get(roomId);
      if (!localSockets?.hostSocket) {
        console.log(`❌ [Local] Room not found: ${roomId}`);
        return { success: false, error: 'Room not found' };
      }
      room = { id: roomId, hostId: nanoid(), createdAt: new Date() };
    }

    if (room.player2Id) {
      console.log(`⛔ [Join] Room full: ${roomId}`);
      return { success: false, error: 'Room is full' };
    }

    try {
      const player2Id = nanoid();
      room.player2Id = player2Id;
      room.lastActivePlayer = player2Id;

      // Update in Redis
      if (this.isRedisConnected && this.redisClient) {
        await this.redisClient.set(`room:${roomId}`, JSON.stringify(room), { EX: 3600 });
        console.log(`💾 [Redis] Player 2 ${player2Id} added to room ${roomId}`);
      }

      // Store local socket reference
      const localSockets = this.localSockets.get(roomId) || {};
      localSockets.guestSocket = guestSocket;
      this.localSockets.set(roomId, localSockets);
      console.log(`🔌 [Local] Guest socket registered for room: ${roomId}`);

      // Notify host via Redis pubsub (for cross-instance communication)
      if (this.isRedisConnected && this.redisClient) {
        await this.redisClient.publish('room-messages', JSON.stringify({
          roomId,
          type: 'to_host',
          payload: { type: 'player_joined' },
          senderId: process.env.REPL_ID || 'unknown'
        }));
      }

      // Also notify locally if host is on this instance
      if (localSockets.hostSocket?.readyState === WebSocket.OPEN) {
        localSockets.hostSocket.send(JSON.stringify({ type: 'player_joined' }));
        console.log(`📤 [Local] Notified host in room: ${roomId}`);
      }

      return { success: true };
    } catch (error) {
      console.error('❌ [Join Error]:', error);
      return { success: false, error: 'Internal error joining room' };
    }
  }

  async removePlayer(socket: WebSocket) {
    for (const [roomId, sockets] of this.localSockets.entries()) {
      const isPlayer1 = sockets.hostSocket === socket;
      const isPlayer2 = sockets.guestSocket === socket;

      if (isPlayer1 || isPlayer2) {
        const playerNum = isPlayer1 ? '1' : '2';
        console.log(`⏳ [Disconnect] Player ${playerNum} disconnected from room ${roomId}, grace period started`);

        // Get room data to preserve player ID
        let playerId = '';
        if (this.isRedisConnected && this.redisClient) {
          const roomData = await this.redisClient.get(`room:${roomId}`);
          if (roomData) {
            const room: GameRoom = JSON.parse(roomData);
            playerId = isPlayer1 ? room.player1Id : (room.player2Id || '');
          }
        }

        // Set grace period timeout - 30 seconds for reconnection
        const timeout = setTimeout(async () => {
          console.log(`🚪 [Disconnect] Grace period expired for player ${playerNum} in room: ${roomId}`);

          // Check if other player is still connected
          const otherSocket = isPlayer1 ? sockets.guestSocket : sockets.hostSocket;
          const otherConnected = otherSocket?.readyState === WebSocket.OPEN;

          if (otherConnected) {
            // Notify other player that opponent permanently disconnected
            otherSocket.send(JSON.stringify({ type: 'opponent_left_permanently' }));

            if (this.isRedisConnected && this.redisClient) {
              await this.redisClient.publish('room-messages', JSON.stringify({
                roomId,
                type: isPlayer1 ? 'to_guest' : 'to_host',
                payload: { type: 'opponent_left_permanently' },
                senderId: process.env.REPL_ID || 'unknown'
              }));

              // Update room - remove disconnected player but keep room alive
              const roomData = await this.redisClient.get(`room:${roomId}`);
              if (roomData) {
                const room: GameRoom = JSON.parse(roomData);
                if (isPlayer1) {
                  room.player2Id = undefined;
                } else {
                  room.player2Id = undefined;
                }
                await this.redisClient.set(`room:${roomId}`, JSON.stringify(room), { EX: 3600 });
              }
            }
          } else {
            // Both players gone, delete room
            console.log(`🗑️ [Disconnect] Both players gone, deleting room: ${roomId}`);
            if (this.isRedisConnected && this.redisClient) {
              await this.redisClient.del(`room:${roomId}`);
            }
            this.localSockets.delete(roomId);
          }

          this.disconnectedHosts.delete(roomId);
        }, 30000); // 30 second grace period for reconnection

        this.disconnectedHosts.set(roomId, { timeout, hostId: playerId });

        if (isPlayer1) {
          sockets.hostSocket = undefined;
        } else {
          sockets.guestSocket = undefined;
        }

        console.log(`🔌 [Disconnect] Player ${playerNum} socket cleared in room: ${roomId}`);
        break;
      }
    }
  }

  async broadcastToRoom(roomId: string, message: any, excludeSocket?: WebSocket) {
    const localSockets = this.localSockets.get(roomId);
    const msg = JSON.stringify(message);

    // Check if both players are on this instance
    const bothPlayersLocal = localSockets?.hostSocket && localSockets?.guestSocket;

    // Send to local sockets
    if (localSockets) {
      if (localSockets.hostSocket !== excludeSocket && localSockets.hostSocket?.readyState === WebSocket.OPEN) {
        localSockets.hostSocket.send(msg);
      }
      if (localSockets.guestSocket !== excludeSocket && localSockets.guestSocket?.readyState === WebSocket.OPEN) {
        localSockets.guestSocket.send(msg);
      }
    }

    // Only use Redis if players are on different instances
    if (this.isRedisConnected && this.redisClient && !bothPlayersLocal) {
      await this.redisClient.publish('room-messages', JSON.stringify({
        roomId,
        type: excludeSocket === localSockets?.hostSocket ? 'to_guest' : 'to_host',
        payload: message,
        senderId: process.env.REPL_ID || 'unknown'
      }));
    }
  }

  getRooms() {
    return this.localSockets;
  }
}

export const gameRoomManager = new GameRoomManager();