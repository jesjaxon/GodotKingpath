import { WebSocket } from 'ws';
import { nanoid, customAlphabet } from 'nanoid';

export interface GameRoom {
  id: string;
  hostId: string;
  guestId?: string;
  hostSocket: WebSocket;
  guestSocket?: WebSocket;
  gameState: any;
  createdAt: Date;
}

class GameRoomManager {
  private rooms: Map<string, GameRoom> = new Map();

  createRoom(hostSocket: WebSocket): string {
    // Generate room IDs with only uppercase letters (no numbers)
    const generateRoomId = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ', 6);
    const roomId = generateRoomId();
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
}

export const gameRoomManager = new GameRoomManager();