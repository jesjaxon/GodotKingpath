
import { WebSocket } from 'ws';
import { nanoid } from 'nanoid';

interface QueuedPlayer {
  playerId: string;
  playerName: string;
  rating: number;
  socket: WebSocket;
  queuedAt: Date;
}

class MatchmakingQueue {
  private queue: QueuedPlayer[] = [];
  private botMatchTimeout = 10000; // 10 seconds before matching with bot

  addToQueue(player: QueuedPlayer) {
    this.queue.push(player);
    console.log(`Player ${player.playerName} (${player.rating}) added to queue. Queue size: ${this.queue.length}`);
    
    // Try to find a match immediately
    this.tryMatch(player);
    
    // Set timeout for bot match
    setTimeout(() => {
      this.matchWithBot(player);
    }, this.botMatchTimeout);
  }

  removeFromQueue(playerId: string) {
    const index = this.queue.findIndex(p => p.playerId === playerId);
    if (index !== -1) {
      this.queue.splice(index, 1);
      console.log(`Player ${playerId} removed from queue. Queue size: ${this.queue.length}`);
    }
  }

  private tryMatch(newPlayer: QueuedPlayer) {
    // Find best match based on rating (within 200 points)
    const ratingRange = 200;
    const potentialMatches = this.queue.filter(p => 
      p.playerId !== newPlayer.playerId &&
      Math.abs(p.rating - newPlayer.rating) <= ratingRange
    );

    if (potentialMatches.length > 0) {
      // Get closest rating match
      const opponent = potentialMatches.reduce((closest, current) => {
        const closestDiff = Math.abs(closest.rating - newPlayer.rating);
        const currentDiff = Math.abs(current.rating - newPlayer.rating);
        return currentDiff < closestDiff ? current : closest;
      });

      this.createMatch(newPlayer, opponent);
    }
  }

  private createMatch(player1: QueuedPlayer, player2: QueuedPlayer) {
    // Remove both from queue
    this.removeFromQueue(player1.playerId);
    this.removeFromQueue(player2.playerId);

    const roomId = nanoid(8).toUpperCase();

    console.log(`Match created: ${player1.playerName} vs ${player2.playerName} (Room: ${roomId})`);

    // Notify both players
    if (player1.socket.readyState === WebSocket.OPEN) {
      player1.socket.send(JSON.stringify({
        type: 'match_found',
        roomId,
        isHost: true,
        opponent: {
          name: player2.playerName,
          rating: player2.rating
        }
      }));
    }

    if (player2.socket.readyState === WebSocket.OPEN) {
      player2.socket.send(JSON.stringify({
        type: 'match_found',
        roomId,
        isHost: false,
        opponent: {
          name: player1.playerName,
          rating: player1.rating
        }
      }));
    }
  }

  private matchWithBot(player: QueuedPlayer) {
    // Check if player is still in queue
    if (!this.queue.find(p => p.playerId === player.playerId)) {
      return; // Already matched
    }

    this.removeFromQueue(player.playerId);

    // Determine bot difficulty based on player rating
    const botDifficulty = this.calculateBotDifficulty(player.rating);
    const roomId = nanoid(8).toUpperCase();

    // Generate realistic bot names
    const botNames = [
      'Alex', 'Jordan', 'Casey', 'Morgan', 'Taylor', 'Riley', 'Quinn', 'Sam',
      'Chris', 'Jamie', 'Skyler', 'Avery', 'Dakota', 'Sage', 'River', 'Phoenix'
    ];
    const botName = botNames[Math.floor(Math.random() * botNames.length)];
    const botRating = this.getBotRating(botDifficulty);

    console.log(`Bot match created for ${player.playerName} vs ${botName} (Difficulty: ${botDifficulty})`);

    if (player.socket.readyState === WebSocket.OPEN) {
      player.socket.send(JSON.stringify({
        type: 'match_found',
        roomId,
        isHost: true,
        opponent: {
          name: botName,
          rating: botRating,
          isBot: true,
          difficulty: botDifficulty
        }
      }));
    }
  }

  private calculateBotDifficulty(playerRating: number): string {
    if (playerRating < 800) return 'Easy';
    if (playerRating < 1200) return 'Medium';
    if (playerRating < 1600) return 'Hard';
    return 'Expert';
  }

  private getBotRating(difficulty: string): number {
    const ratings = {
      'Easy': 600,
      'Medium': 1000,
      'Hard': 1400,
      'Expert': 1800
    };
    return ratings[difficulty as keyof typeof ratings] || 1000;
  }
}

export const matchmakingQueue = new MatchmakingQueue();
