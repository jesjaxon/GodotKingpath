import { WebSocket } from 'ws';
import { nanoid } from 'nanoid';
import { db } from './db';
import { gameRooms, roomMessages } from '../shared/schema';
import { eq, and, lt, sql } from 'drizzle-orm';

export interface GameRoomWithSockets {
  id: string;
  hostId: string;
  guestId?: string;
  hostSocket: WebSocket;
  guestSocket?: WebSocket;
}

const WORDS = [
  'KNIGHT', 'BISHOP', 'ROOK', 'QUEEN', 'KING', 'PAWN', 'CASTLE', 'CHECK',
  'MATE', 'DRAGON', 'CROWN', 'SWORD', 'SHIELD', 'THRONE', 'GLORY', 'VICTORY',
  'HONOR', 'BRAVE', 'NOBLE', 'ROYAL', 'POWER', 'MAGIC', 'STORM', 'FIRE',
  'STEEL', 'GOLD', 'SILVER', 'DIAMOND', 'RUBY', 'EMERALD', 'TIGER', 'LION',
  'EAGLE', 'HAWK', 'WOLF', 'BEAR', 'THUNDER', 'LIGHTNING', 'ARROW', 'BLADE'
];

export const INSTANCE_ID = nanoid(8);
const STARTUP_TIME = new Date().toISOString();

console.log(`\n========================================`);
console.log(`🚀 SERVER INSTANCE STARTED`);
console.log(`   Instance ID: ${INSTANCE_ID}`);
console.log(`   Startup Time: ${STARTUP_TIME}`);
console.log(`========================================\n`);

class GameRoomManager {
  private sockets: Map<string, { hostSocket?: WebSocket; guestSocket?: WebSocket; isHost: boolean }> = new Map();
  private cleanupInterval: NodeJS.Timeout;
  private messagePollingInterval: NodeJS.Timeout;

  constructor() {
    this.cleanupInterval = setInterval(() => {
      this.cleanupOldRooms();
    }, 120 * 1000);

    this.messagePollingInterval = setInterval(() => {
      this.pollForMessages();
    }, 500);

    console.log(`[${INSTANCE_ID}] GameRoomManager initialized with message polling`);
  }

  private async cleanupOldRooms() {
    try {
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      await db.delete(gameRooms)
        .where(and(
          sql`${gameRooms.guestId} IS NULL`,
          lt(gameRooms.createdAt, thirtyMinutesAgo)
        ));

      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      await db.delete(roomMessages)
        .where(lt(roomMessages.createdAt, fiveMinutesAgo));

      console.log(`[${INSTANCE_ID}] Cleaned up old rooms and messages`);
    } catch (error) {
      console.error(`[${INSTANCE_ID}] Error cleaning up:`, error);
    }
  }

  private async pollForMessages() {
    try {
      const messages = await db.select()
        .from(roomMessages)
        .where(and(
          eq(roomMessages.targetInstanceId, INSTANCE_ID),
          eq(roomMessages.processed, false)
        ));

      for (const msg of messages) {
        await this.handleRelayedMessage(msg.roomId, msg.messageType, msg.payload as any);
        
        await db.update(roomMessages)
          .set({ processed: true })
          .where(eq(roomMessages.id, msg.id));
      }
    } catch (error) {
      // Silently fail on polling errors to avoid log spam
    }
  }

  private async handleRelayedMessage(roomId: string, messageType: string, payload: any) {
    const socketData = this.sockets.get(roomId);
    if (!socketData) {
      console.log(`[${INSTANCE_ID}] Received relay for room ${roomId} but no local socket`);
      return;
    }

    console.log(`[${INSTANCE_ID}] 📨 Processing relayed message: ${messageType} for room ${roomId}`);

    const message = JSON.stringify({ type: messageType, ...payload });

    if (socketData.isHost && socketData.hostSocket?.readyState === WebSocket.OPEN) {
      socketData.hostSocket.send(message);
      console.log(`[${INSTANCE_ID}] Delivered to host socket`);
    }
    
    if (!socketData.isHost && socketData.guestSocket?.readyState === WebSocket.OPEN) {
      socketData.guestSocket.send(message);
      console.log(`[${INSTANCE_ID}] Delivered to guest socket`);
    }
  }

  async sendToRoom(roomId: string, messageType: string, payload: any, fromHost: boolean) {
    console.log(`[${INSTANCE_ID}] 📤 sendToRoom: ${messageType} for ${roomId} (from ${fromHost ? 'host' : 'guest'})`);
    
    const rooms = await db.select().from(gameRooms).where(eq(gameRooms.id, roomId));
    if (rooms.length === 0) {
      console.log(`[${INSTANCE_ID}] Room ${roomId} not found in database`);
      return;
    }

    const room = rooms[0];
    const targetInstanceId = fromHost ? room.guestInstanceId : room.hostInstanceId;

    if (!targetInstanceId) {
      console.log(`[${INSTANCE_ID}] No target instance for ${fromHost ? 'guest' : 'host'} in room ${roomId}`);
      return;
    }

    if (targetInstanceId === INSTANCE_ID) {
      const socketData = this.sockets.get(roomId);
      if (socketData) {
        const message = JSON.stringify({ type: messageType, ...payload });
        if (fromHost && socketData.guestSocket?.readyState === WebSocket.OPEN) {
          socketData.guestSocket.send(message);
          console.log(`[${INSTANCE_ID}] Delivered locally to guest`);
        } else if (!fromHost && socketData.hostSocket?.readyState === WebSocket.OPEN) {
          socketData.hostSocket.send(message);
          console.log(`[${INSTANCE_ID}] Delivered locally to host`);
        }
      }
    } else {
      console.log(`[${INSTANCE_ID}] 🌐 Relaying via database to instance ${targetInstanceId}`);
      await db.insert(roomMessages).values({
        roomId,
        targetInstanceId,
        messageType,
        payload,
      });
    }
  }

  async createRoom(hostSocket: WebSocket): Promise<string> {
    const timestamp = new Date().toISOString();
    console.log(`\n[${timestamp}] [${INSTANCE_ID}] 🎮 Creating new room...`);
    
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

      const existing = await db.select().from(gameRooms).where(eq(gameRooms.id, roomId));
      if (existing.length === 0) break;
    } while (true);

    const hostId = nanoid();

    await db.insert(gameRooms).values({
      id: roomId,
      hostId,
      hostInstanceId: INSTANCE_ID,
    });

    this.sockets.set(roomId, { hostSocket, isHost: true });

    console.log(`[${INSTANCE_ID}] ✅ Room ${roomId} created`);
    console.log(`   Host Instance: ${INSTANCE_ID}`);
    console.log(`   Total local rooms: ${this.sockets.size}`);
    
    return roomId;
  }

  async joinRoom(roomId: string, guestSocket: WebSocket): Promise<{ success: boolean; error?: string }> {
    const timestamp = new Date().toISOString();
    console.log(`\n[${timestamp}] [${INSTANCE_ID}] 🚪 JOIN ROOM: ${roomId}`);
    
    try {
      const rooms = await db.select().from(gameRooms).where(eq(gameRooms.id, roomId));
      
      if (rooms.length === 0) {
        console.log(`[${INSTANCE_ID}] ❌ Room ${roomId} not found in database`);
        const allRooms = await db.select().from(gameRooms);
        console.log(`   Available rooms (${allRooms.length}): ${allRooms.map(r => r.id).join(', ') || 'none'}`);
        return { success: false, error: 'Room not found' };
      }

      const room = rooms[0];
      console.log(`[${INSTANCE_ID}] 📋 Room found:`);
      console.log(`   Host Instance: ${room.hostInstanceId}`);
      console.log(`   Guest Instance: ${room.guestInstanceId || 'none'}`);
      console.log(`   Has Guest: ${room.guestId ? 'yes' : 'no'}`);
      
      if (room.guestId) {
        console.log(`[${INSTANCE_ID}] ❌ Room is full`);
        return { success: false, error: 'Room is full' };
      }

      const guestId = nanoid();

      await db.update(gameRooms)
        .set({ 
          guestId,
          guestInstanceId: INSTANCE_ID,
          lastActivityAt: new Date().toISOString()
        })
        .where(eq(gameRooms.id, roomId));

      this.sockets.set(roomId, { guestSocket, isHost: false });

      console.log(`[${INSTANCE_ID}] ✅ Guest joined room ${roomId}`);
      console.log(`   Guest Instance: ${INSTANCE_ID}`);
      console.log(`   Host Instance: ${room.hostInstanceId}`);

      if (room.hostInstanceId === INSTANCE_ID) {
        const hostSocketData = this.sockets.get(roomId);
        if (hostSocketData?.hostSocket?.readyState === WebSocket.OPEN) {
          hostSocketData.hostSocket.send(JSON.stringify({ type: 'player_joined' }));
          console.log(`[${INSTANCE_ID}] 📤 Notified host locally`);
        }
      } else if (room.hostInstanceId) {
        console.log(`[${INSTANCE_ID}] 🌐 Relaying player_joined to host instance ${room.hostInstanceId}`);
        await db.insert(roomMessages).values({
          roomId,
          targetInstanceId: room.hostInstanceId,
          messageType: 'player_joined',
          payload: {},
        });
      }

      return { success: true };
    } catch (error) {
      console.error(`[${INSTANCE_ID}] ❌ Error in joinRoom:`, error);
      return { success: false, error: 'Internal error joining room' };
    }
  }

  async removePlayer(socket: WebSocket) {
    for (const [roomId, socketData] of Array.from(this.sockets.entries())) {
      const isHostSocket = socketData.hostSocket === socket;
      const isGuestSocket = socketData.guestSocket === socket;

      if (isHostSocket || isGuestSocket) {
        console.log(`[${INSTANCE_ID}] 👋 Player disconnected from room ${roomId} (${isHostSocket ? 'host' : 'guest'})`);

        if (isHostSocket) {
          await db.delete(gameRooms).where(eq(gameRooms.id, roomId));
          
          const room = await db.select().from(gameRooms).where(eq(gameRooms.id, roomId));
          if (room.length > 0 && room[0].guestInstanceId && room[0].guestInstanceId !== INSTANCE_ID) {
            await db.insert(roomMessages).values({
              roomId,
              targetInstanceId: room[0].guestInstanceId,
              messageType: 'opponent_disconnected',
              payload: {},
            });
          }
          
          if (socketData.guestSocket?.readyState === WebSocket.OPEN) {
            socketData.guestSocket.send(JSON.stringify({ type: 'opponent_disconnected' }));
          }
          
          this.sockets.delete(roomId);
        } else {
          await db.update(gameRooms)
            .set({ guestId: null, guestInstanceId: null })
            .where(eq(gameRooms.id, roomId));
          
          const room = await db.select().from(gameRooms).where(eq(gameRooms.id, roomId));
          if (room.length > 0 && room[0].hostInstanceId && room[0].hostInstanceId !== INSTANCE_ID) {
            await db.insert(roomMessages).values({
              roomId,
              targetInstanceId: room[0].hostInstanceId,
              messageType: 'opponent_disconnected',
              payload: {},
            });
          }
          
          if (socketData.hostSocket?.readyState === WebSocket.OPEN) {
            socketData.hostSocket.send(JSON.stringify({ type: 'opponent_disconnected' }));
          }
          
          socketData.guestSocket = undefined;
        }
        break;
      }
    }
  }

  broadcastToRoom(roomId: string, message: any, excludeSocket?: WebSocket) {
    const socketData = this.sockets.get(roomId);
    if (!socketData) return;

    const msg = JSON.stringify(message);

    if (socketData.hostSocket !== excludeSocket && socketData.hostSocket?.readyState === WebSocket.OPEN) {
      socketData.hostSocket.send(msg);
    }

    if (socketData.guestSocket && socketData.guestSocket !== excludeSocket && socketData.guestSocket.readyState === WebSocket.OPEN) {
      socketData.guestSocket.send(msg);
    }
  }

  async relayGameMessage(roomId: string, message: any, fromSocket: WebSocket) {
    const socketData = this.sockets.get(roomId);
    if (!socketData) {
      console.log(`[${INSTANCE_ID}] No local socket data for room ${roomId}`);
      return;
    }

    const isFromHost = socketData.hostSocket === fromSocket;
    const isFromGuest = socketData.guestSocket === fromSocket;

    if (!isFromHost && !isFromGuest) {
      console.log(`[${INSTANCE_ID}] Message from unknown socket for room ${roomId}`);
      return;
    }

    console.log(`[${INSTANCE_ID}] 📨 Relaying ${message.type} from ${isFromHost ? 'host' : 'guest'}`);

    const rooms = await db.select().from(gameRooms).where(eq(gameRooms.id, roomId));
    if (rooms.length === 0) return;

    const room = rooms[0];
    const targetInstanceId = isFromHost ? room.guestInstanceId : room.hostInstanceId;

    if (!targetInstanceId) {
      console.log(`[${INSTANCE_ID}] No target instance available`);
      return;
    }

    if (targetInstanceId === INSTANCE_ID) {
      const msg = JSON.stringify(message);
      if (isFromHost && socketData.guestSocket?.readyState === WebSocket.OPEN) {
        socketData.guestSocket.send(msg);
      } else if (isFromGuest && socketData.hostSocket?.readyState === WebSocket.OPEN) {
        socketData.hostSocket.send(msg);
      }
    } else {
      await db.insert(roomMessages).values({
        roomId,
        targetInstanceId,
        messageType: message.type,
        payload: message,
      });
      console.log(`[${INSTANCE_ID}] 🌐 Message queued for instance ${targetInstanceId}`);
    }
  }

  getSockets() {
    return this.sockets;
  }

  getInstanceId() {
    return INSTANCE_ID;
  }
}

export const gameRoomManager = new GameRoomManager();
