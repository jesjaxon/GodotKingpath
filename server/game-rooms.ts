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
  player1Id?: string; // Added for player identification
  player2Id?: string; // Added for player identification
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
  // Assuming playerSockets and findRoomByPlayer exist for the handleMove function
  private playerSockets: Map<string, WebSocket> = new Map();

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
      createdAt: new Date(),
      player1Id: hostId // Assign hostId as player1Id
    });

    // Assume playerSockets map is managed elsewhere or here
    this.playerSockets.set(hostId, hostSocket);

    return roomId;
  }

  joinRoom(roomId: string, guestSocket: WebSocket): { success: boolean; error?: string; playerId?: string } {
    const room = this.rooms.get(roomId);

    if (!room) {
      return { success: false, error: 'Room not found' };
    }

    if (room.guestSocket) {
      return { success: false, error: 'Room is full' };
    }

    const guestId = nanoid();
    room.guestId = guestId;
    room.guestSocket = guestSocket;
    room.player2Id = guestId; // Assign guestId as player2Id

    // Assume playerSockets map is managed elsewhere or here
    this.playerSockets.set(guestId, guestSocket);

    // Broadcast to host that guest has joined
    if (room.hostSocket.readyState === WebSocket.OPEN) {
      room.hostSocket.send(JSON.stringify({ type: 'player_joined' }));
    }

    // Send confirmation to guest
    if (guestSocket.readyState === WebSocket.OPEN) {
      guestSocket.send(JSON.stringify({ type: 'guest_joined' }));
    }

    return { success: true, playerId: guestId };
  }

  getRoom(roomId: string): GameRoom | undefined {
    return this.rooms.get(roomId);
  }

  findRoomByPlayer(playerId: string): GameRoom | undefined {
    for (const room of this.rooms.values()) {
      if (room.hostId === playerId || room.guestId === playerId) {
        return room;
      }
    }
    return undefined;
  }

  removePlayer(socket: WebSocket, playerId?: string) {
    for (const [roomId, room] of this.rooms.entries()) {
      let playerLeft = false;
      if (room.hostSocket === socket) {
        playerLeft = true;
        // Notify other player that opponent disconnected
        const otherSocket = room.guestSocket;
        if (otherSocket && otherSocket.readyState === WebSocket.OPEN) {
          otherSocket.send(JSON.stringify({ type: 'opponent_disconnected' }));
        }
        // Clean up room if host leaves
        this.rooms.delete(roomId);
        if (playerId) this.playerSockets.delete(playerId);
        console.log(`Host left room: ${roomId}. Room deleted.`);
        break;
      } else if (room.guestSocket === socket) {
        playerLeft = true;
        // Notify other player that opponent disconnected
        const otherSocket = room.hostSocket;
        if (otherSocket && otherSocket.readyState === WebSocket.OPEN) {
          otherSocket.send(JSON.stringify({ type: 'opponent_disconnected' }));
        }
        // Remove guest from room, but keep room for host
        room.guestId = undefined;
        room.guestSocket = undefined;
        room.player2Id = undefined;
        console.log(`Guest left room: ${roomId}. Guest removed.`);
        if (playerId) this.playerSockets.delete(playerId);
        break;
      }
    }
  }

  // Updated to broadcast the complete state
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

  // Updated handleMove function as per the user's request
  handleMove(playerId: string, moveData: any) {
    const room = this.findRoomByPlayer(playerId);
    if (!room) {
      console.log('Room not found for player:', playerId);
      return;
    }

    // Ensure the move is valid for the current player's turn (this logic is assumed)
    // For demonstration, we'll assume moveData.state contains the updated game state

    // Update the room's game state with the new state
    this.updateGameState(room.id, moveData.state);

    // Broadcast the move and the complete new state to the other player
    const otherPlayerId = room.player1Id === playerId ? room.player2Id : room.player1Id;
    if (otherPlayerId) {
      const otherSocket = this.playerSockets.get(otherPlayerId);
      if (otherSocket && otherSocket.readyState === WebSocket.OPEN) {
        console.log('Broadcasting move and state to other player');
        otherSocket.send(JSON.stringify({
          type: 'opponent_move',
          move: moveData.move,
          state: moveData.state // Send the complete updated state
        }));
      }
    }

    // Optionally, broadcast the move and state to the player who made the move as well,
    // to confirm the state update and ensure client-side consistency.
    const currentPlayerSocket = this.playerSockets.get(playerId);
    if (currentPlayerSocket && currentPlayerSocket.readyState === WebSocket.OPEN) {
      currentPlayerSocket.send(JSON.stringify({
        type: 'your_move_confirmed', // Or a similar type
        move: moveData.move,
        state: moveData.state
      }));
    }
  }

  updateGameState(roomId: string, gameState: any) {
    const room = this.rooms.get(roomId);
    if (room) {
      room.gameState = gameState;
      // Optionally broadcast the updated state to both players if needed
      // This might be redundant if handleMove already broadcasts the state
      // this.broadcastToRoom(roomId, { type: 'game_state_updated', state: gameState });
    }
  }

  getRooms() {
    return this.rooms;
  }
}

export const gameRoomManager = new GameRoomManager();