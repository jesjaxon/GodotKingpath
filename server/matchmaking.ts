import { WebSocket } from 'ws';
import { nanoid } from 'nanoid';

interface QueuedPlayer {
  playerId: string;
  playerName: string;
  rating: number;
  socket: WebSocket;
  queuedAt: Date;
  gameSettings?: any;
}

class MatchmakingQueue {
  private queue: QueuedPlayer[] = [];
  private botMatchTimeout = 10000; // 10 seconds before matching with bot

  addToQueue(player: QueuedPlayer, forceBot?: boolean, botDifficulty?: string, gameSettings?: any) {
    if (forceBot === true) {
      // Immediately match with bot if forced
      console.log(`Forcing bot match for ${player.playerName} at difficulty ${botDifficulty}`);
      this.matchWithBot(player, botDifficulty, gameSettings);
      return;
    }

    console.log(`Player ${player.playerName} (${player.rating}) added to queue. Queue size: ${this.queue.length}`);

    // Try to find a real player match immediately
    const matchFound = this.tryMatch(player, gameSettings);

    if (!matchFound) {
      // Add to queue with gameSettings stored on player for later matching
      const playerWithSettings = { ...player, gameSettings };
      this.queue.push(playerWithSettings);

      const isLabyrinth = gameSettings?.gameType === 'chess-labyrinth';
      
      // Set timeout for bot match fallback (10 seconds for King's Path, 15 seconds for Labyrinth)
      const timeoutMs = isLabyrinth ? 15000 : 10000;
      
      setTimeout(() => {
        // Check if still in queue (not matched with real player)
        if (this.queue.find(p => p.playerId === player.playerId)) {
          console.log(`No real player found for ${player.playerName} after ${timeoutMs / 1000}s, matching with bot`);
          this.matchWithBot(player, undefined, gameSettings);
        }
      }, timeoutMs);
    }
  }

  removeFromQueue(playerId: string) {
    const index = this.queue.findIndex(p => p.playerId === playerId);
    if (index !== -1) {
      this.queue.splice(index, 1);
      console.log(`Player ${playerId} removed from queue. Queue size: ${this.queue.length}`);
    }
  }

  private tryMatch(newPlayer: QueuedPlayer, gameSettings?: any): boolean {
    // Find best match based on rating (within 500 points for faster matching)
    const ratingRange = 500;
    const newPlayerGameType = gameSettings?.gameType || 'conquest';
    const newPlayerGameMode = gameSettings?.gameMode || 'conquest';
    
    const potentialMatches = this.queue.filter(p => {
      // Don't match with self
      if (p.playerId === newPlayer.playerId) return false;
      
      // Check rating range
      if (Math.abs(p.rating - newPlayer.rating) > ratingRange) return false;
      
      // Filter by game type - only match players searching for the same game
      const playerGameType = p.gameSettings?.gameType || 'conquest';
      const playerGameMode = p.gameSettings?.gameMode || 'conquest';
      
      // Must match exact game type
      if (playerGameType !== newPlayerGameType) return false;
      
      // For Chess Labyrinth, must also match exact game mode (runner vs classic)
      if (newPlayerGameType === 'chess-labyrinth') {
        if (playerGameMode !== newPlayerGameMode) return false;
      }
      
      return true;
    });

    if (potentialMatches.length > 0) {
      // Get closest rating match
      const opponent = potentialMatches.reduce((closest, current) => {
        const closestDiff = Math.abs(closest.rating - newPlayer.rating);
        const currentDiff = Math.abs(current.rating - newPlayer.rating);
        return currentDiff < closestDiff ? current : closest;
      });

      this.createMatch(newPlayer, opponent);
      return true;
    }
    return false;
  }

  private async createMatch(player1: QueuedPlayer, player2: QueuedPlayer) {
    // Remove both from queue
    this.removeFromQueue(player1.playerId);
    this.removeFromQueue(player2.playerId);

    console.log(`🎯 PvP Match found: ${player1.playerName} vs ${player2.playerName}`);
    console.log(`Player 1 socket state: ${player1.socket.readyState === WebSocket.OPEN ? 'OPEN' : 'CLOSED'}`);
    console.log(`Player 2 socket state: ${player2.socket.readyState === WebSocket.OPEN ? 'OPEN' : 'CLOSED'}`);

    // Verify both sockets are open
    if (player1.socket.readyState !== WebSocket.OPEN || player2.socket.readyState !== WebSocket.OPEN) {
      console.error('❌ One or both player sockets are not open, cannot create match');
      return;
    }

    // Create a room for the PvP match with both players registered
    const { gameRoomManager } = await import('./game-rooms');
    const roomId = await gameRoomManager.createRoomWithBothPlayers(player1.socket, player2.socket);

    console.log(`✓ Created room ${roomId} with both players registered`);
    console.log(`   Player 1 socket ready: ${player1.socket.readyState === WebSocket.OPEN}`);
    console.log(`   Player 2 socket ready: ${player2.socket.readyState === WebSocket.OPEN}`);

    // Small delay to ensure both sockets are ready
    await new Promise(resolve => setTimeout(resolve, 100));

    // Use player1's game settings (both players should have matching settings)
    const matchGameSettings = player1.gameSettings || {
      boardSize: 8,
      gameMode: 'hardcore',
      kingPosition: 'bottom-right'
    };

    // Notify Player 1 (always goes first - Blue/White)
    if (player1.socket.readyState === WebSocket.OPEN) {
      const player1Message = {
        type: 'match_found',
        roomId: roomId,
        isHost: false,
        playerNumber: 1,
        playerName: player1.playerName,
        opponentName: player2.playerName,
        playerRating: player1.rating,
        opponentRating: player2.rating,
        opponent: {
          name: player2.playerName,
          rating: player2.rating,
          isBot: false
        },
        playerProfileId: player1.playerId,
        opponentProfileId: player2.playerId,
        gameSettings: matchGameSettings
      };
      player1.socket.send(JSON.stringify(player1Message));
      console.log(`✓ Sent match_found to Player 1 (${player1.playerName}) with mode: ${matchGameSettings.gameMode}`);
    }

    // Notify Player 2 (always goes second - Red/Black)
    if (player2.socket.readyState === WebSocket.OPEN) {
      const player2Message = {
        type: 'match_found',
        roomId: roomId,
        isHost: false,
        playerNumber: 2,
        playerName: player2.playerName,
        opponentName: player1.playerName,
        playerRating: player2.rating,
        opponentRating: player1.rating,
        opponent: {
          name: player1.playerName,
          rating: player1.rating,
          isBot: false
        },
        playerProfileId: player2.playerId,
        opponentProfileId: player1.playerId,
        gameSettings: matchGameSettings
      };
      player2.socket.send(JSON.stringify(player2Message));
      console.log(`✓ Sent match_found to Player 2 (${player2.playerName}) with mode: ${matchGameSettings.gameMode}`);
    }

    console.log(`✅ Match setup complete: Player 1 (${player1.playerName}) vs Player 2 (${player2.playerName})`);
  }

  private async matchWithBot(player: QueuedPlayer, customDifficulty?: string, gameSettings?: any) {
    const isLabyrinth = gameSettings?.gameType === 'chess-labyrinth';
    
    // Remove player from queue first
    this.removeFromQueue(player.playerId);

    // Import db and schema
    const { db } = await import('./db');
    const { playerProfiles } = await import('../shared/schema');
    const { eq } = await import('drizzle-orm');

    let botLevel: number;

    if (customDifficulty) {
      // Map difficulty string to bot level
      const difficultyToLevel: Record<string, number> = {
        'Beginner': 1,
        'Easy': 2,
        'Medium': 5,
        'Hard': 7,
        'Expert': 9,
        'Grandmaster': 10
      };
      botLevel = difficultyToLevel[customDifficulty] || 5;
    } else {
      // Match bot level based on player rating
      if (player.rating < 300) botLevel = 1;
      else if (player.rating < 400) botLevel = 2;
      else if (player.rating < 500) botLevel = 3;
      else if (player.rating < 600) botLevel = 4;
      else if (player.rating < 700) botLevel = 5;
      else if (player.rating < 900) botLevel = 6;
      else if (player.rating < 1100) botLevel = 7;
      else if (player.rating < 1300) botLevel = 8;
      else if (player.rating < 1500) botLevel = 9;
      else botLevel = 10;
    }

    // Get or create persistent bot profile
    const botDeviceId = `bot_level_${botLevel}`;
    let botProfile = await db.select().from(playerProfiles)
      .where(eq(playerProfiles.deviceId, botDeviceId))
      .limit(1);

    if (botProfile.length === 0) {
      // Create new bot profile with anonymous names
      const botNames = [
        'Anonymous1001',
        'Anonymous2002',
        'Anonymous3003',
        'Anonymous4004',
        'Anonymous5005',
        'Anonymous6006',
        'Anonymous7007',
        'Anonymous8008',
        'Anonymous9009',
        'Anonymous1010'
      ];

      const baseRatings = [200, 400, 600, 700, 800, 1000, 1200, 1400, 1600, 1800];

      botProfile = await db.insert(playerProfiles).values({
        deviceId: botDeviceId,
        playerName: botNames[botLevel - 1],
        rating: baseRatings[botLevel - 1],
        gamesPlayed: 0,
        gamesWon: 0
      }).returning();
    }

    const bot = botProfile[0];

    console.log(`🤖 Bot match: ${player.playerName} (${player.rating}) vs ${bot.playerName} (${bot.rating}, Level ${botLevel}, mode: ${gameSettings?.gameMode || 'conquest'})`);

    if (player.socket.readyState === WebSocket.OPEN) {
      const matchData = {
        type: 'match_found',
        roomId: null, // No room needed for bot matches
        isHost: true,
        opponent: {
          name: bot.playerName,
          rating: bot.rating,
          isBot: true,
          profileId: bot.id
        },
        opponentProfileId: bot.id,
        gameSettings: {
          boardSize: gameSettings?.boardSize || 8,
          gameMode: gameSettings?.gameMode || 'conquest',
          kingPosition: gameSettings?.kingPosition || 'bottom-right',
          botName: bot.playerName,
          botRating: bot.rating,
          botProfileId: bot.id,
          botLevel: botLevel
        }
      };
      console.log('✅ Sending bot match data:', matchData);
      player.socket.send(JSON.stringify(matchData));
    } else {
      console.error('Player socket closed before bot match could be sent');
    }
  }

  private getDifficultyFromRating(rating: number): string {
    if (rating >= 1300) return 'Grandmaster';
    if (rating >= 1100) return 'Expert';
    if (rating >= 800) return 'Hard';
    if (rating >= 500) return 'Medium';
    if (rating >= 300) return 'Easy';
    return 'Beginner';
  }

  private getBotRatingFromDifficulty(difficulty: string): number {
    const ratings = {
      'Beginner': 200,
      'Easy': 400,
      'Medium': 600,
      'Hard': 900,
      'Expert': 1200,
      'Grandmaster': 1500
    };
    return ratings[difficulty as keyof typeof ratings] || 600;
  }
}

export const matchmakingQueue = new MatchmakingQueue();