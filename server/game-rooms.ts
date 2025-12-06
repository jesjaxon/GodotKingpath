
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
    const timestamp = new Date().toISOString();
    console.log(`\n[${timestamp}] 🎮 Creating new room...`);
    
    let roomId: string;
    let attempts = 0;
    
    do {
      const word = WORDS[Math.floor(Math.random() * WORDS.length)];
      const num = Math.floor(Math.random() * 100).toString().padStart(2, '0');
      roomId = `${word}${num}`;
      attempts++;

      if (attempts > 1000) {
        console.log(`⚠️ Failed to find unique room ID after 1000 attempts, using nanoid`);
        roomId = nanoid(8).toUpperCase();
        break;
      }

      // Check if room exists in database
      const existing = await db.select().from(gameRooms).where(eq(gameRooms.id, roomId));
      if (existing.length === 0) break;
    } while (true);

    const hostId = nanoid();

    console.log(`📝 Storing room in database...`);
    console.log(`  Room ID: ${roomId}`);
    console.log(`  Host ID: ${hostId}`);
    console.log(`  Instance: ${INSTANCE_ID}`);
    
    // Store in database with instance ID for sticky sessions
    await db.insert(gameRooms).values({
      id: roomId,
      hostId,
      instanceId: INSTANCE_ID,
    });

    // Store socket in memory
    this.sockets.set(roomId, { hostSocket });

    console.log(`✅ Room created successfully`);
    console.log(`  Host socket ready: ${hostSocket.readyState === WebSocket.OPEN}`);
    console.log(`  Total rooms in memory: ${this.sockets.size}`);
    console.log(`  Total rooms in DB: ${(await db.select().from(gameRooms)).length}`);
    
    return roomId;
  }

  async joinRoom(roomId: string, guestSocket: WebSocket): Promise<{ success: boolean; error?: string }> {
    const timestamp = new Date().toISOString();
    console.log(`\n[${timestamp}] 🚪 JOIN ROOM REQUEST`);
    console.log(`  Room ID: ${roomId}`);
    console.log(`  Instance: ${INSTANCE_ID}`);
    console.log(`  Guest socket state: ${guestSocket.readyState}`);
    
    try {
      // Check database for room
      console.log(`📋 Querying database for room: ${roomId}`);
      const rooms = await db.select().from(gameRooms).where(eq(gameRooms.id, roomId));
      
      console.log(`  Query result: ${rooms.length > 0 ? '✅ Room found' : '❌ Room not found'}`);
      
      if (rooms.length === 0) {
        console.log(`❌ Room not found in database: ${roomId}`);
        // List all rooms for debugging
        const allRooms = await db.select().from(gameRooms);
        console.log(`  Available rooms in DB (${allRooms.length}):`);
        allRooms.forEach(r => {
          console.log(`    - ${r.id} (Instance: ${r.instanceId}, Guest: ${r.guestId ? 'Yes' : 'No'})`);
        });
        return { success: false, error: 'Room not found' };
      }

      const room = rooms[0];
      console.log(`  Room details:`);
      console.log(`    Host ID: ${room.hostId}`);
      console.log(`    Guest ID: ${room.guestId || 'None'}`);
      console.log(`    Instance ID: ${room.instanceId}`);
      console.log(`    Created: ${room.createdAt}`);
      
      if (room.guestId) {
        console.log('❌ Room is full (already has a guest)');
        return { success: false, error: 'Room is full' };
      }

      const guestId = nanoid();
      console.log(`  Generated guest ID: ${guestId}`);

      // Update database
      console.log(`📝 Updating database with guest info...`);
      await db.update(gameRooms)
        .set({ 
          guestId,
          lastActivityAt: new Date().toISOString()
        })
        .where(eq(gameRooms.id, roomId));
      console.log(`  ✅ Database updated`);

      // Store guest socket in memory
      const socketData = this.sockets.get(roomId);
      console.log(`  Memory socket lookup: ${socketData ? 'Found' : 'Not found'}`);
      
      if (socketData) {
        socketData.guestSocket = guestSocket;
        console.log(`  ✅ Guest socket stored in memory`);
        
        // Notify host that guest joined
        if (socketData.hostSocket && socketData.hostSocket.readyState === WebSocket.OPEN) {
          socketData.hostSocket.send(JSON.stringify({ type: 'player_joined' }));
          console.log(`  📤 Notified host that guest joined`);
        } else {
          console.log(`  ⚠️ Host socket not available (state: ${socketData.hostSocket?.readyState || 'null'})`);
        }
      } else {
        // Room exists in DB but host socket not on this instance
        console.log(`  ⚠️ Room ${roomId} found in DB but host not on this instance`);
        console.log(`    This might be a cross-instance connection`);
        console.log(`    Storing guest socket anyway`);
        this.sockets.set(roomId, { hostSocket: null as any, guestSocket });
      }

      console.log(`✅ Join successful for room: ${roomId}`);
      console.log(`  Total rooms in memory: ${this.sockets.size}`);
      return { success: true };
    } catch (error) {
      console.error(`❌ Error in joinRoom:`, error);
      console.error(`  Stack: ${(error as Error).stack}`);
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
