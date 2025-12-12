
import { WebSocket } from 'ws';
import { nanoid } from 'nanoid';
import { createClient } from 'redis';

export interface GameRoom {
  id: string;
  hostId: string;
  guestId?: string;
  createdAt: Date;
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

  async reconnectHost(roomId: string, hostSocket: WebSocket): Promise<{ success: boolean; error?: string; hasGuest?: boolean }> {
    console.log(`🔄 [Reconnect] Host attempting to reconnect to room: ${roomId}`);
    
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
      // Cancel the cleanup timeout
      clearTimeout(disconnectedHost.timeout);
      this.disconnectedHosts.delete(roomId);
    }

    // Restore host socket
    const sockets = this.localSockets.get(roomId) || {};
    sockets.hostSocket = hostSocket;
    this.localSockets.set(roomId, sockets);

    const hasGuest = !!room.guestId && !!sockets.guestSocket;

    console.log(`✅ [Reconnect] Host successfully reconnected to room: ${roomId}, guest present: ${hasGuest}`);
    return { success: true, hasGuest };
  }

  async createRoom(hostSocket: WebSocket): Promise<string> {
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

    const hostId = nanoid();
    const room: GameRoom = {
      id: roomId,
      hostId,
      createdAt: new Date()
    };

    // Store in Redis if available
    if (this.isRedisConnected && this.redisClient) {
      await this.redisClient.set(`room:${roomId}`, JSON.stringify(room), { EX: 3600 }); // 1 hour expiry
      console.log(`🏠 [Redis] Room created: ${roomId}`);
    }

    // Store local socket reference
    this.localSockets.set(roomId, { hostSocket });
    console.log(`🔌 [Local] Host socket registered for room: ${roomId}`);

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

    if (room.guestId) {
      console.log(`⛔ [Join] Room full: ${roomId}`);
      return { success: false, error: 'Room is full' };
    }

    try {
      const guestId = nanoid();
      room.guestId = guestId;

      // Update in Redis
      if (this.isRedisConnected && this.redisClient) {
        await this.redisClient.set(`room:${roomId}`, JSON.stringify(room), { EX: 3600 });
        console.log(`💾 [Redis] Guest ${guestId} added to room ${roomId}`);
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
      if (sockets.hostSocket === socket) {
        // Host disconnected - add grace period for reconnection (30 seconds)
        console.log(`⏳ [Disconnect] Host disconnected from room ${roomId}, grace period started`);
        
        // Get room data to preserve host ID
        let hostId = '';
        if (this.isRedisConnected && this.redisClient) {
          const roomData = await this.redisClient.get(`room:${roomId}`);
          if (roomData) {
            const room: GameRoom = JSON.parse(roomData);
            hostId = room.hostId;
          }
        }

        // Set grace period timeout
        const timeout = setTimeout(async () => {
          console.log(`🚪 [Disconnect] Grace period expired, removing room: ${roomId}`);
          
          // Notify guest
          if (sockets.guestSocket?.readyState === WebSocket.OPEN) {
            sockets.guestSocket.send(JSON.stringify({ type: 'opponent_disconnected' }));
          }

          // Publish to Redis for cross-instance notification
          if (this.isRedisConnected && this.redisClient) {
            await this.redisClient.publish('room-messages', JSON.stringify({
              roomId,
              type: 'to_guest',
              payload: { type: 'opponent_disconnected' },
              senderId: process.env.REPL_ID || 'unknown'
            }));
            await this.redisClient.del(`room:${roomId}`);
          }

          this.localSockets.delete(roomId);
          this.disconnectedHosts.delete(roomId);
        }, 60000); // 60 second (1 minute) grace period

        this.disconnectedHosts.set(roomId, { timeout, hostId });
        sockets.hostSocket = undefined;
        break;
      } else if (sockets.guestSocket === socket) {
        // Guest disconnected
        if (sockets.hostSocket?.readyState === WebSocket.OPEN) {
          sockets.hostSocket.send(JSON.stringify({ type: 'opponent_disconnected' }));
        }

        // Publish to Redis
        if (this.isRedisConnected && this.redisClient) {
          await this.redisClient.publish('room-messages', JSON.stringify({
            roomId,
            type: 'to_host',
            payload: { type: 'opponent_disconnected' },
            senderId: process.env.REPL_ID || 'unknown'
          }));

          // Update room in Redis
          const roomData = await this.redisClient.get(`room:${roomId}`);
          if (roomData) {
            const room: GameRoom = JSON.parse(roomData);
            room.guestId = undefined;
            await this.redisClient.set(`room:${roomId}`, JSON.stringify(room), { EX: 3600 });
          }
        }

        sockets.guestSocket = undefined;
        console.log(`🚪 [Disconnect] Guest left room: ${roomId}`);
        break;
      }
    }
  }

  async broadcastToRoom(roomId: string, message: any, excludeSocket?: WebSocket) {
    const localSockets = this.localSockets.get(roomId);
    const msg = JSON.stringify(message);

    // Send to local sockets
    if (localSockets) {
      if (localSockets.hostSocket !== excludeSocket && localSockets.hostSocket?.readyState === WebSocket.OPEN) {
        localSockets.hostSocket.send(msg);
      }
      if (localSockets.guestSocket !== excludeSocket && localSockets.guestSocket?.readyState === WebSocket.OPEN) {
        localSockets.guestSocket.send(msg);
      }
    }

    // Broadcast via Redis for cross-instance delivery
    if (this.isRedisConnected && this.redisClient) {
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
