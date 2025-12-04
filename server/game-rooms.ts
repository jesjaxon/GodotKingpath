
import { WebSocket } from 'ws';
import { nanoid } from 'nanoid';
import { db } from './db';
import { gameRooms } from '../shared/schema';
import { eq, and, lt, sql } from 'drizzle-orm';

export interface GameRoomWithSockets {
  id: string;
  hostId: string;
  guestId?: string;
  hostSocket: WebSocket;
  guestSocket?: WebSocket;
}

// Word list for generating memorable room codes
const WORDS = [
  'KNIGHT', 'BISHOP', 'ROOK', 'QUEEN', 'KING', 'PAWN', 'CASTLE', 'CHECK',
  'MATE', 'DRAGON', 'CROWN', 'SWORD', 'SHIELD', 'THRONE', 'GLORY', 'VICTORY',
  'HONOR', 'BRAVE', 'NOBLE', 'ROYAL', 'POWER', 'MAGIC', 'STORM', 'FIRE',
  'STEEL', 'GOLD', 'SILVER', 'DIAMOND', 'RUBY', 'EMERALD', 'TIGER', 'LION',
  'EAGLE', 'HAWK', 'WOLF', 'BEAR', 'THUNDER', 'LIGHTNING', 'ARROW', 'BLADE'
];

// Generate a unique instance ID for this server process
const INSTANCE_ID = nanoid(8);

class GameRoomManager {
  // Store WebSocket connections in memory (these can't be in DB)
  private sockets: Map<string, { hostSocket: WebSocket; guestSocket?: WebSocket }> = new Map();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Clean up old rooms from database every 2 minutes
    this.cleanupInterval = setInterval(() => {
      this.cleanupOldRooms();
    }, 120 * 1000);
  }

  private async cleanupOldRooms() {
    try {
      // Delete rooms older than 30 minutes with no guest
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      await db.delete(gameRooms)
        .where(and(
          eq(gameRooms.guestId, sql`NULL`),
          lt(gameRooms.createdAt, thirtyMinutesAgo)
        ));
      
      console.log('Cleaned up old rooms from database');
    } catch (error) {
      console.error('Error cleaning up rooms:', error);
    }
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

      // Check if room exists in database
      const existing = await db.select().from(gameRooms).where(eq(gameRooms.id, roomId));
      if (existing.length === 0) break;
    } while (true);

    const hostId = nanoid();

    // Store in database with instance ID for sticky sessions
    await db.insert(gameRooms).values({
      id: roomId,
      hostId,
      instanceId: INSTANCE_ID, // Track which server instance has the WebSocket
    });

    // Store socket in memory
    this.sockets.set(roomId, { hostSocket });

    console.log(`Room created in database: ${roomId} on instance: ${INSTANCE_ID}`);
    return roomId;
  }

  async joinRoom(roomId: string, guestSocket: WebSocket): Promise<{ success: boolean; error?: string }> {
    console.log(`GameRoomManager.joinRoom called with: ${roomId} on instance: ${INSTANCE_ID}`);
    
    try {
      // Check database for room
      const rooms = await db.select().from(gameRooms).where(eq(gameRooms.id, roomId));
      
      console.log('Database query result:', rooms.length > 0 ? 'Room found' : 'Room not found');
      
      if (rooms.length === 0) {
        console.log('Room not found in database:', roomId);
        // List all rooms for debugging
        const allRooms = await db.select().from(gameRooms);
        console.log('Available rooms in DB:', allRooms.map(r => r.id).join(', '));
        return { success: false, error: 'Room not found' };
      }

      const room = rooms[0];
      
      // Check if room is on a different instance
      if (room.instanceId && room.instanceId !== INSTANCE_ID) {
        console.log(`WARNING: Room ${roomId} is on instance ${room.instanceId}, but this is instance ${INSTANCE_ID}`);
        console.log('This means the host is connected to a different server. WebSocket relay not implemented.');
        return { success: false, error: 'Room is on a different server instance. Please try again or have the host recreate the room.' };
      }

      if (room.guestId) {
        console.log('Room is full');
        return { success: false, error: 'Room is full' };
      }

      const guestId = nanoid();

      // Update database
      await db.update(gameRooms)
        .set({ 
          guestId,
          lastActivityAt: new Date().toISOString()
        })
        .where(eq(gameRooms.id, roomId));

      // Store guest socket in memory
      const socketData = this.sockets.get(roomId);
      if (socketData) {
        socketData.guestSocket = guestSocket;
        
        // Notify host that guest joined
        if (socketData.hostSocket.readyState === WebSocket.OPEN) {
          socketData.hostSocket.send(JSON.stringify({ type: 'player_joined' }));
          console.log('Notified host in room:', roomId);
        }
      } else {
        console.log(`ERROR: Room ${roomId} found in DB but host socket not in memory on this instance`);
        return { success: false, error: 'Room host is not connected. Please ask them to recreate the room.' };
      }

      console.log('Join successful for room:', roomId);
      return { success: true };
    } catch (error) {
      console.error('Error in joinRoom:', error);
      return { success: false, error: 'Internal error joining room' };
    }
  }

  async removePlayer(socket: WebSocket) {
    for (const [roomId, socketData] of this.sockets.entries()) {
      if (socketData.hostSocket === socket) {
        // Host left - delete room from database
        await db.delete(gameRooms).where(eq(gameRooms.id, roomId));
        
        // Notify guest
        if (socketData.guestSocket && socketData.guestSocket.readyState === WebSocket.OPEN) {
          socketData.guestSocket.send(JSON.stringify({ type: 'opponent_disconnected' }));
        }
        
        this.sockets.delete(roomId);
        console.log(`Host left room: ${roomId}. Room deleted from database.`);
        break;
      } else if (socketData.guestSocket === socket) {
        // Guest left - update database
        await db.update(gameRooms)
          .set({ guestId: null })
          .where(eq(gameRooms.id, roomId));
        
        // Notify host
        if (socketData.hostSocket && socketData.hostSocket.readyState === WebSocket.OPEN) {
          socketData.hostSocket.send(JSON.stringify({ type: 'opponent_disconnected' }));
        }
        
        socketData.guestSocket = undefined;
        console.log(`Guest left room: ${roomId}. Guest removed from database.`);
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

  getSockets() {
    return this.sockets;
  }
}

export const gameRoomManager = new GameRoomManager();
