import { WebSocket } from 'ws';
import { nanoid } from 'nanoid';

export interface GameRoom {
  id: string;
  hostId: string;
  guestId?: string;
  hostSocket: WebSocket;
  guestSocket?: WebSocket;
  gameState: any;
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
      // Only clean up rooms that don't have a guest and are old
      if (!room.guestSocket && room.createdAt < tenMinutesAgo) {
        this.rooms.delete(roomId);
        console.log(`Cleaned up empty room: ${roomId}`);
      }
    }
  }

  createRoom(hostSocket: WebSocket): string {
    // Generate room ID using word + 2 digits for better uniqueness
    let roomId: string;
    let attempts = 0;
    do {
      const word = WORDS[Math.floor(Math.random() * WORDS.length)];
      const num = Math.floor(Math.random() * 100).toString().padStart(2, '0');
      roomId = `${word}${num}`;
      attempts++;
      
      // Safety check to prevent infinite loop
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
      guestId: undefined, // Initialize guestId as undefined
      guestSocket: undefined, // Initialize guestSocket as undefined
      gameState: null,
      createdAt: new Date()
    });

    return roomId;
  }

  joinRoom(roomId: string, guestSocket: WebSocket): { success: boolean; error?: string } {
    const room = this.rooms.get(roomId);

    if (!room) {
      return { success: false, error: 'Room not found' };
    }

    if (room.guestSocket) {
      return { success: false, error: 'Room is full' };
    }

    room.guestId = nanoid();
    room.guestSocket = guestSocket;

    return { success: true };
  }

  getRoom(roomId: string): GameRoom | undefined {
    return this.rooms.get(roomId);
  }

  removePlayer(socket: WebSocket) {
    for (const [roomId, room] of this.rooms.entries()) {
      if (room.hostSocket === socket || room.guestSocket === socket) {
        // Notify other player that opponent disconnected
        const otherSocket = room.hostSocket === socket ? room.guestSocket : room.hostSocket;
        if (otherSocket && otherSocket.readyState === WebSocket.OPEN) {
          otherSocket.send(JSON.stringify({ type: 'opponent_disconnected' }));
        }
        this.rooms.delete(roomId);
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

  updateGameState(roomId: string, gameState: any) {
    const room = this.rooms.get(roomId);
    if (room) {
      room.gameState = gameState;
    }
  }

  getRooms() {
    return this.rooms;
  }
}

export const gameRoomManager = new GameRoomManager();