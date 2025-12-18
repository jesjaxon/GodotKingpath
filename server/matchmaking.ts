
import { WebSocket } from 'ws';
import { BotAI } from './bot-ai';
import { gameRoomManager } from './game-rooms';
import { nanoid } from 'nanoid';

interface QueuedPlayer {
  playerId: string;
  playerName: string;
  rating: number;
  socket: WebSocket;
  queuedAt: Date;
}

interface GameSettings {
  boardSize: number;
  gameMode: string;
  kingPosition: string;
}

class MatchmakingQueue {
  private queue: QueuedPlayer[] = [];
  private readonly RATING_TOLERANCE = 200;
  private readonly MAX_WAIT_TIME = 30000; // 30 seconds before matching with bot

  addToQueue(
    player: QueuedPlayer,
    forceBot: boolean = false,
    botDifficulty?: string,
    gameSettings?: GameSettings
  ) {
    console.log(`🎮 Adding player ${player.playerName} to queue (rating: ${player.rating})`);

    // If forcing bot match, create bot opponent immediately
    if (forceBot) {
      this.createBotMatch(player, botDifficulty, gameSettings);
      return;
    }

    // Check if there's a suitable opponent in queue
    const opponentIndex = this.findSuitableOpponent(player);

    if (opponentIndex !== -1) {
      const opponent = this.queue[opponentIndex];
      this.queue.splice(opponentIndex, 1);
      this.createPvPMatch(player, opponent, gameSettings);
    } else {
      // Add to queue
      this.queue.push(player);

      // Set timeout to match with bot if no human opponent found
      setTimeout(() => {
        const stillInQueue = this.queue.findIndex(p => p.playerId === player.playerId);
        if (stillInQueue !== -1) {
          console.log(`⏱️ Player ${player.playerName} waited too long, matching with bot`);
          this.queue.splice(stillInQueue, 1);
          this.createBotMatch(player, undefined, gameSettings);
        }
      }, this.MAX_WAIT_TIME);

      // Notify player they're in queue
      player.socket.send(JSON.stringify({
        type: 'queue_joined',
        position: this.queue.length
      }));
    }
  }

  removeFromQueue(playerId: string) {
    const index = this.queue.findIndex(p => p.playerId === playerId);
    if (index !== -1) {
      this.queue.splice(index, 1);
      console.log(`❌ Removed player ${playerId} from queue`);
    }
  }

  private findSuitableOpponent(player: QueuedPlayer): number {
    return this.queue.findIndex(
      p => Math.abs(p.rating - player.rating) <= this.RATING_TOLERANCE
    );
  }

  private async createPvPMatch(player1: QueuedPlayer, player2: QueuedPlayer, gameSettings?: GameSettings) {
    console.log(`🤝 Creating PvP match: ${player1.playerName} vs ${player2.playerName}`);

    const roomId = nanoid(8);

    // Notify both players
    player1.socket.send(JSON.stringify({
      type: 'match_found',
      isPvP: true,
      roomId,
      opponentName: player2.playerName,
      opponentRating: player2.rating,
      isPlayer1: true,
      gameSettings: gameSettings || { boardSize: 8, gameMode: 'conquest', kingPosition: 'bottom-right' }
    }));

    player2.socket.send(JSON.stringify({
      type: 'match_found',
      isPvP: true,
      roomId,
      opponentName: player1.playerName,
      opponentRating: player1.rating,
      isPlayer1: false,
      gameSettings: gameSettings || { boardSize: 8, gameMode: 'conquest', kingPosition: 'bottom-right' }
    }));
  }

  private createBotMatch(player: QueuedPlayer, botDifficulty?: string, gameSettings?: GameSettings) {
    console.log(`🤖 Creating bot match for ${player.playerName}`);

    const difficulty = botDifficulty || this.selectBotDifficulty(player.rating);
    const botProfile = this.generateBotProfile(difficulty, player.rating);

    player.socket.send(JSON.stringify({
      type: 'match_found',
      isPvP: false,
      botDifficulty: difficulty,
      botName: botProfile.playerName,
      botRating: botProfile.rating,
      botProfileId: botProfile.id,
      gameSettings: gameSettings || { boardSize: 8, gameMode: 'conquest', kingPosition: 'bottom-right' }
    }));
  }

  private selectBotDifficulty(playerRating: number): string {
    if (playerRating < 800) return 'novice';
    if (playerRating < 1000) return 'easy';
    if (playerRating < 1200) return 'medium';
    if (playerRating < 1400) return 'hard';
    return 'expert';
  }

  private generateBotProfile(difficulty: string, playerRating: number) {
    const botNames = {
      novice: ['Rookie Bot', 'Learner Bot', 'Beginner Bot'],
      easy: ['Casual Bot', 'Amateur Bot', 'Student Bot'],
      medium: ['Standard Bot', 'Regular Bot', 'Competent Bot'],
      hard: ['Advanced Bot', 'Expert Bot', 'Master Bot'],
      expert: ['Grandmaster Bot', 'Elite Bot', 'Champion Bot']
    };

    const names = botNames[difficulty as keyof typeof botNames] || botNames.medium;
    const name = names[Math.floor(Math.random() * names.length)];

    const ratingRanges = {
      novice: [600, 800],
      easy: [800, 1000],
      medium: [1000, 1200],
      hard: [1200, 1400],
      expert: [1400, 1600]
    };

    const [minRating, maxRating] = ratingRanges[difficulty as keyof typeof ratingRanges] || [1000, 1200];
    const rating = Math.floor(Math.random() * (maxRating - minRating + 1)) + minRating;

    return {
      id: `bot_${nanoid(6)}`,
      playerName: name,
      level: difficulty === 'novice' ? 1 : difficulty === 'easy' ? 2 : difficulty === 'medium' ? 3 : difficulty === 'hard' ? 4 : 5,
      rating,
      gamesPlayed: Math.floor(Math.random() * 100) + 50,
      gamesWon: Math.floor(Math.random() * 50) + 20
    };
  }

  getQueueLength(): number {
    return this.queue.length;
  }
}

export const matchmakingQueue = new MatchmakingQueue();
