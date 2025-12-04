import { WebSocket } from 'ws';
import { nanoid } from 'nanoid';

export interface GameRoom {
  id: string;
  hostId: string;
  guestId?: string;
  hostSocket: WebSocket;
  guestSocket?: WebSocket;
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
  private rooms: Map<string, GameRoom> = new Map();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Clean up empty rooms older than 10 minutes every minute
    this.cleanupInterval = setInterval(() => {
      this.cleanupOldRooms();
    }, 60 * 1000);
  }

  private cleanupOldRooms() {
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    for (const [roomId, room] of this.rooms.entries()) {
      if (!room.guestSocket && room.createdAt < tenMinutesAgo) {
        this.rooms.delete(roomId);
        console.log(`Cleaned up empty room: ${roomId}`);
      }
    }
  }

  createRoom(hostSocket: WebSocket): string {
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
    } while (this.rooms.has(roomId));

    const hostId = nanoid();

    this.rooms.set(roomId, {
      id: roomId,
      hostId,
      hostSocket,
      createdAt: new Date()
    });

    return roomId;
  }

  joinRoom(roomId: string, guestSocket: WebSocket): { success: boolean; error?: string } {
    console.log('GameRoomManager.joinRoom called with:', roomId);
    console.log('Total rooms:', this.rooms.size);
    
    const room = this.rooms.get(roomId);

    if (!room) {
      console.log('Room not found:', roomId);
      console.log('Available rooms:', Array.from(this.rooms.keys()));
      return { success: false, error: 'Room not found' };
    }

    console.log('Room found:', roomId);
    console.log('Room has guest?', !!room.guestSocket);
    console.log('Host socket state:', room.hostSocket.readyState);

    if (room.guestSocket) {
      console.log('Room is full');
      return { success: false, error: 'Room is full' };
    }

    try {
      const guestId = nanoid();
      room.guestId = guestId;
      room.guestSocket = guestSocket;
      console.log('Guest assigned to room:', roomId, 'Guest ID:', guestId);

      // Notify host that guest joined
      if (room.hostSocket.readyState === WebSocket.OPEN) {
        room.hostSocket.send(JSON.stringify({ type: 'player_joined' }));
        console.log('Notified host in room:', roomId);
      } else {
        console.log('WARNING: Host socket not open, state:', room.hostSocket.readyState);
      }

      console.log('Join successful for room:', roomId);
      return { success: true };
    } catch (error) {
      console.error('Error in joinRoom:', error);
      return { success: false, error: 'Internal error joining room' };
    }
  }

  removePlayer(socket: WebSocket) {
    for (const [roomId, room] of this.rooms.entries()) {
      if (room.hostSocket === socket) {
        // Notify guest that host disconnected
        if (room.guestSocket && room.guestSocket.readyState === WebSocket.OPEN) {
          room.guestSocket.send(JSON.stringify({ type: 'opponent_disconnected' }));
        }
        this.rooms.delete(roomId);
        console.log(`Host left room: ${roomId}. Room deleted.`);
        break;
      } else if (room.guestSocket === socket) {
        // Notify host that guest disconnected
        if (room.hostSocket && room.hostSocket.readyState === WebSocket.OPEN) {
          room.hostSocket.send(JSON.stringify({ type: 'opponent_disconnected' }));
        }
        room.guestId = undefined;
        room.guestSocket = undefined;
        console.log(`Guest left room: ${roomId}. Guest removed.`);
        break;
      }
    }
  }

  broadcastToRoom(roomId: string, message: any, excludeSocket?: WebSocket) {
    const room = this.rooms.get(roomId);
    if (!room) return;

    const msg = JSON.stringify(message);

    if (room.hostSocket !== excludeSocket && room.hostSocket.readyState === WebSocket.OPEN) {
      room.hostSocket.send(msg);
    }

    if (room.guestSocket && room.guestSocket !== excludeSocket && room.guestSocket.readyState === WebSocket.OPEN) {
      room.guestSocket.send(msg);
    }
  }

  getRooms() {
    return this.rooms;
  }
}

export const gameRoomManager = new GameRoomManager();