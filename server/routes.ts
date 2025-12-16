import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertGameAttemptSchema, insertLevelSchema } from "@shared/schema";
import { generateLevelName, calculateDifficulty } from "./level-names";
import { db } from "./db";
import { gameAttempts, levels, leaderboardScores, playerProfiles, matchHistory, dailyScores, friendships, messages } from "../shared/schema";
import { eq, desc, asc, and, sql, or, like } from "drizzle-orm";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Save a game attempt
  app.post("/api/game-attempts", async (req, res) => {
    try {
      const parsed = insertGameAttemptSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request body" });
      }

      const attempt = await storage.createGameAttempt(parsed.data);
      res.json(attempt);
    } catch (error) {
      console.error("Error saving game attempt:", error);
      res.status(500).json({ error: "Failed to save game attempt" });
    }
  });

  // Get game attempts for a user
  app.get("/api/game-attempts/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const { gridSize } = req.query;

      let attempts;
      if (gridSize) {
        attempts = await storage.getGameAttemptsByGridSize(userId, parseInt(gridSize as string));
      } else {
        attempts = await storage.getGameAttempts(userId);
      }

      res.json(attempts);
    } catch (error) {
      console.error("Error fetching game attempts:", error);
      res.status(500).json({ error: "Failed to fetch game attempts" });
    }
  });

  // Get stats summary
  app.get("/api/game-stats/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const attempts = await storage.getGameAttempts(userId);

      const stats = {
        totalAttempts: attempts.length,
        completedAttempts: attempts.filter(a => a.completed).length,
        averageMovesPerGridSize: {} as Record<number, number>,
        bestMovesCounts: {} as Record<number, number>,
      };

      // Calculate stats by grid size
      for (const gridSize of [3, 4, 5, 6]) {
        const gridAttempts = attempts.filter(a => a.gridSize === gridSize && a.completed);
        if (gridAttempts.length > 0) {
          const avgMoves = gridAttempts.reduce((sum, a) => sum + a.moves, 0) / gridAttempts.length;
          stats.averageMovesPerGridSize[gridSize] = Math.round(avgMoves * 10) / 10;
          stats.bestMovesCounts[gridSize] = Math.min(...gridAttempts.map(a => a.moves));
        }
      }

      res.json(stats);
    } catch (error) {
      console.error("Error fetching game stats:", error);
      res.status(500).json({ error: "Failed to fetch game stats" });
    }
  });

  // Save a generated level
  app.post("/api/levels", async (req, res) => {
    try {
      const parsed = insertLevelSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request body" });
      }

      const level = await storage.createLevel(parsed.data);
      res.json(level);
    } catch (error) {
      console.error("Error saving level:", error);
      res.status(500).json({ error: "Failed to save level" });
    }
  });

  // Get all levels
  app.get("/api/levels", async (req, res) => {
    try {
      const { gridSize } = req.query;
      let levels;
      if (gridSize) {
        levels = await storage.getLevelsByGridSize(parseInt(gridSize as string));
      } else {
        levels = await storage.getAllLevels();
      }
      res.json(levels);
    } catch (error) {
      console.error("Error fetching levels:", error);
      res.status(500).json({ error: "Failed to fetch levels" });
    }
  });

  // Increment level played count
  app.post("/api/levels/:levelId/play", async (req, res) => {
    try {
      await storage.incrementLevelPlayed(req.params.levelId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error updating level:", error);
      res.status(500).json({ error: "Failed to update level" });
    }
  });

  // Increment level completed count
  app.post("/api/levels/:levelId/complete", async (req, res) => {
    try {
      await storage.incrementLevelCompleted(req.params.levelId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error updating level:", error);
      res.status(500).json({ error: "Failed to update level" });
    }
  });

  // Generate level name
  app.post("/api/levels/generate-name", async (req, res) => {
    try {
      const { gridSize, optimalMoves, seed, boardState } = req.body;
      const name = generateLevelName(gridSize, optimalMoves, seed, boardState);
      const difficulty = calculateDifficulty(gridSize, optimalMoves);
      res.json({ name, difficulty });
    } catch (error) {
      console.error("Error generating name:", error);
      res.status(500).json({ error: "Failed to generate name" });
    }
  });

  // Get today's daily puzzle (or a specific date in dev mode)
  app.get("/api/daily-puzzle", async (req, res) => {
    try {
      const { date } = req.query;
      const dailyPuzzle = await storage.getTodaysDailyPuzzle(date as string | undefined);
      res.json(dailyPuzzle || null);
    } catch (error) {
      console.error("Error fetching daily puzzle:", error);
      res.status(500).json({ error: "Failed to fetch daily puzzle" });
    }
  });

  // Create today's daily puzzle (if it doesn't exist)
  app.post("/api/daily-puzzle", async (req, res) => {
    try {
      const { date, ...levelData } = req.body;
      const parsed = insertLevelSchema.safeParse(levelData);
      if (!parsed.success) {
        return res.status(400).json({ error: "Invalid request body" });
      }
      const targetDate = date || new Date().toISOString().split('T')[0];

      // Check if already exists to prevent duplicates
      const existing = await storage.getTodaysDailyPuzzle(targetDate);
      if (existing) {
        return res.json(existing);
      }

      const dailyPuzzle = await storage.createDailyPuzzle(parsed.data, targetDate);
      res.json(dailyPuzzle);
    } catch (error) {
      console.error("Error creating daily puzzle:", error);
      res.status(500).json({ error: "Failed to create daily puzzle" });
    }
  });

  // Submit score to leaderboard
  app.post("/api/leaderboard", async (req, res) => {
    try {
      const { levelId, playerName, moves, timeSeconds } = req.body;
      if (!levelId || !playerName || moves === undefined || timeSeconds === undefined) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const score = await storage.createLeaderboardScore({
        levelId,
        playerName: playerName.trim(),
        moves,
        timeSeconds
      });
      res.json(score);
    } catch (error) {
      console.error("Error saving score:", error);
      res.status(500).json({ error: "Failed to save score" });
    }
  });

  // Get leaderboard for a level
  app.get("/api/leaderboard/:levelId", async (req, res) => {
    const { levelId } = req.params;
    const scores = await db.select().from(leaderboardScores)
      .where(eq(leaderboardScores.levelId, levelId))
      .orderBy(asc(leaderboardScores.moves), asc(leaderboardScores.timeSeconds))
      .limit(100);

    res.json(scores);
  });

  // Get or create player profile
  app.post("/api/player/profile", async (req, res) => {
    const { deviceId, playerName } = req.body;

    let profile = await db.select().from(playerProfiles)
      .where(eq(playerProfiles.deviceId, deviceId))
      .limit(1);

    if (profile.length === 0) {
      // Create new profile with AnonymousXXXX name if not provided
      const randomNum = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
      const defaultName = playerName || `Anonymous${randomNum}`;
      const newProfile = await db.insert(playerProfiles).values({
        deviceId,
        playerName: defaultName,
        rating: 500,
        gamesPlayed: 0,
        gamesWon: 0
      }).returning();
      res.json(newProfile[0]);
    } else {
      res.json(profile[0]);
    }
  });

  // Update player name
  app.put("/api/player/profile/:profileId/name", async (req, res) => {
    const { profileId } = req.params;
    const { playerName } = req.body;

    const updated = await db.update(playerProfiles)
      .set({
        playerName,
        updatedAt: sql`now()`
      })
      .where(eq(playerProfiles.id, profileId))
      .returning();

    res.json(updated[0]);
  });

  // Reset player account
  app.post("/api/player/profile/:profileId/reset", async (req, res) => {
    const { profileId } = req.params;

    // Generate new random anonymous name in AnonymousXXXX format
    const randomNum = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    const newName = `Anonymous${randomNum}`;

    // Reset profile to default values with new random name
    const updated = await db.update(playerProfiles)
      .set({
        playerName: newName,
        rating: 500,
        gamesPlayed: 0,
        gamesWon: 0,
        updatedAt: sql`now()`
      })
      .where(eq(playerProfiles.id, profileId))
      .returning();

    // Delete all match history for this player
    await db.delete(matchHistory)
      .where(eq(matchHistory.player1Id, profileId));

    res.json(updated[0]);
  });

  // Initialize bot profiles
  app.post("/api/bots/initialize", async (req, res) => {
    const baseRatings = [200, 400, 600, 700, 700, 800, 1000, 1200, 1400, 1600];

    const bots = [];
    
    for (let i = 0; i < 10; i++) {
      const botDeviceId = `bot_level_${i + 1}`;
      
      // Check if bot already exists
      let botProfile = await db.select().from(playerProfiles)
        .where(eq(playerProfiles.deviceId, botDeviceId))
        .limit(1);

      if (botProfile.length === 0) {
        // Generate random anonymous name in AnonymousXXXX format
        const randomNum = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        const botName = `Anonymous${randomNum}`;

        // Create new bot profile
        botProfile = await db.insert(playerProfiles).values({
          deviceId: botDeviceId,
          playerName: botName,
          rating: baseRatings[i],
          gamesPlayed: 0,
          gamesWon: 0
        }).returning();
      }
      
      bots.push(botProfile[0]);
    }

    res.json(bots);
  });

  // Get all bot profiles
  app.get("/api/bots/profiles", async (req, res) => {
    const bots = [];
    
    for (let i = 1; i <= 10; i++) {
      const botDeviceId = `bot_level_${i}`;
      const botProfile = await db.select().from(playerProfiles)
        .where(eq(playerProfiles.deviceId, botDeviceId))
        .limit(1);
      
      if (botProfile.length > 0) {
        // Get match history for this bot
        const matches = await db.select().from(matchHistory)
          .where(or(
            eq(matchHistory.player1Id, botProfile[0].id),
            eq(matchHistory.player2Id, botProfile[0].id)
          ))
          .orderBy(desc(matchHistory.createdAt))
          .limit(20);

        bots.push({
          ...botProfile[0],
          level: i,
          skillLevel: i,
          recentMatches: matches
        });
      }
    }

    res.json(bots);
  });

  // Get specific bot profile with full details
  app.get("/api/bots/profile/:level", async (req, res) => {
    const level = parseInt(req.params.level);
    const botDeviceId = `bot_level_${level}`;
    
    const botProfile = await db.select().from(playerProfiles)
      .where(eq(playerProfiles.deviceId, botDeviceId))
      .limit(1);

    if (botProfile.length === 0) {
      return res.status(404).json({ error: 'Bot not found' });
    }

    // Get all matches for this bot
    const matches = await db.select().from(matchHistory)
      .where(or(
        eq(matchHistory.player1Id, botProfile[0].id),
        eq(matchHistory.player2Id, botProfile[0].id)
      ))
      .orderBy(desc(matchHistory.createdAt));

    // Calculate detailed stats
    const stats = {
      totalGames: matches.length,
      wins: matches.filter(m => m.winnerId === botProfile[0].id).length,
      losses: matches.filter(m => m.winnerId && m.winnerId !== botProfile[0].id).length,
      draws: matches.filter(m => !m.winnerId).length,
      winRate: matches.length > 0 ? (matches.filter(m => m.winnerId === botProfile[0].id).length / matches.length * 100).toFixed(1) : 0,
      averageMoves: matches.length > 0 ? Math.round(matches.reduce((sum, m) => sum + m.movesPlayed, 0) / matches.length) : 0,
      ratingHistory: matches.map(m => ({
        date: m.createdAt,
        rating: m.player1Id === botProfile[0].id ? m.player1Rating : m.player2Rating,
        change: m.player1Id === botProfile[0].id ? m.player1RatingChange : m.player2RatingChange
      }))
    };

    res.json({
      ...botProfile[0],
      level: level,
      skillLevel: level,
      stats,
      recentMatches: matches.slice(0, 20)
    });
  });

  // Update bot rating after match
  app.post("/api/bots/update-rating", async (req, res) => {
    const { botLevel, ratingChange, won } = req.body;
    const botDeviceId = `bot_level_${botLevel}`;
    
    const botProfile = await db.select().from(playerProfiles)
      .where(eq(playerProfiles.deviceId, botDeviceId))
      .limit(1);

    if (botProfile.length === 0) {
      return res.status(404).json({ error: 'Bot not found' });
    }

    const newRating = Math.max(100, botProfile[0].rating + ratingChange);
    
    const updated = await db.update(playerProfiles)
      .set({
        rating: newRating,
        gamesPlayed: sql`${playerProfiles.gamesPlayed} + 1`,
        gamesWon: won ? sql`${playerProfiles.gamesWon} + 1` : playerProfiles.gamesWon,
        updatedAt: sql`now()`
      })
      .where(eq(playerProfiles.id, botProfile[0].id))
      .returning();

    res.json(updated[0]);
  });

  // Reset bot profile
  app.post("/api/bots/profile/:botId/reset", async (req, res) => {
    const { botId } = req.params;

    const botProfile = await db.select().from(playerProfiles)
      .where(eq(playerProfiles.id, botId))
      .limit(1);

    if (botProfile.length === 0) {
      return res.status(404).json({ error: 'Bot not found' });
    }

    // Extract level from deviceId (e.g., bot_level_3 -> 3)
    const levelMatch = botProfile[0].deviceId.match(/bot_level_(\d+)/);
    if (!levelMatch) {
      return res.status(400).json({ error: 'Invalid bot deviceId' });
    }
    const level = parseInt(levelMatch[1]);

    // Base ratings for each level
    const baseRatings = [200, 400, 600, 700, 700, 800, 1000, 1200, 1400, 1600];
    const baseRating = baseRatings[level - 1] || 500;

    // Generate new anonymous name in AnonymousXXXX format
    const randomNum = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    const newName = `Anonymous${randomNum}`;

    // Reset bot stats
    const updated = await db.update(playerProfiles)
      .set({
        playerName: newName,
        rating: baseRating,
        gamesPlayed: 0,
        gamesWon: 0,
        updatedAt: sql`now()`
      })
      .where(eq(playerProfiles.id, botId))
      .returning();

    // Delete all match history for this bot
    await db.delete(matchHistory)
      .where(or(
        eq(matchHistory.player1Id, botId),
        eq(matchHistory.player2Id, botId)
      ));

    res.json(updated[0]);
  });

  // Reset all bots
  app.post("/api/bots/reset-all", async (req, res) => {
    const resetBots = [];
    const baseRatings = [200, 400, 600, 700, 700, 800, 1000, 1200, 1400, 1600];

    for (let i = 1; i <= 10; i++) {
      const botDeviceId = `bot_level_${i}`;
      const botProfile = await db.select().from(playerProfiles)
        .where(eq(playerProfiles.deviceId, botDeviceId))
        .limit(1);

      if (botProfile.length > 0) {
        const botId = botProfile[0].id;
        const baseRating = baseRatings[i - 1] || 500;

        // Generate new anonymous name in AnonymousXXXX format
        const randomNum = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        const newName = `Anonymous${randomNum}`;

        // Reset bot stats
        const updated = await db.update(playerProfiles)
          .set({
            playerName: newName,
            rating: baseRating,
            gamesPlayed: 0,
            gamesWon: 0,
            updatedAt: sql`now()`
          })
          .where(eq(playerProfiles.id, botId))
          .returning();

        // Delete all match history for this bot
        await db.delete(matchHistory)
          .where(or(
            eq(matchHistory.player1Id, botId),
            eq(matchHistory.player2Id, botId)
          ));

        resetBots.push(updated[0]);
      }
    }

    res.json({ success: true, resetBots });
  });


  // Record match result
  app.post("/api/match/result", async (req, res) => {
    const {
      player1Id,
      player2Id,
      isBot,
      botRating,
      winnerId,
      gameMode,
      movesPlayed,
      durationSeconds
    } = req.body;

    // Get current ratings
    const player1Profile = await db.select().from(playerProfiles)
      .where(eq(playerProfiles.id, player1Id))
      .limit(1);

    if (player1Profile.length === 0) {
      return res.status(404).json({ error: 'Player profile not found' });
    }

    let player2Rating = 500;
    if (isBot) {
      // Use provided bot rating
      player2Rating = botRating || 500;
    } else if (player2Id) {
      const player2Profile = await db.select().from(playerProfiles)
        .where(eq(playerProfiles.id, player2Id))
        .limit(1);
      player2Rating = player2Profile[0]?.rating || 500;
    }

    const player1Rating = player1Profile[0].rating;

    // Calculate ELO changes with proper rating differential
    const K = 32; // K-factor
    const expected1 = 1 / (1 + Math.pow(10, (player2Rating - player1Rating) / 400));
    const expected2 = 1 / (1 + Math.pow(10, (player1Rating - player2Rating) / 400));

    const score1 = winnerId === player1Id ? 1 : (winnerId ? 0 : 0.5);
    const score2 = isBot ? (winnerId === player1Id ? 0 : 1) : (winnerId === player2Id ? 1 : (winnerId ? 0 : 0.5));

    const ratingChange1 = Math.round(K * (score1 - expected1));
    const ratingChange2 = isBot ? 0 : Math.round(K * (score2 - expected2));

    console.log(`📊 Rating calculation: Player ${player1Rating} vs ${isBot ? 'Bot' : 'Player'} ${player2Rating}`);
    console.log(`📊 Expected: ${expected1.toFixed(3)} | Actual: ${score1} | Change: ${ratingChange1 > 0 ? '+' : ''}${ratingChange1}`);

    // Update player 1 rating
    const newRating = Math.max(100, player1Rating + ratingChange1); // Min rating 100
    await db.update(playerProfiles)
      .set({
        rating: newRating,
        gamesPlayed: sql`${playerProfiles.gamesPlayed} + 1`,
        gamesWon: winnerId === player1Id ? sql`${playerProfiles.gamesWon} + 1` : playerProfiles.gamesWon,
        updatedAt: sql`now()`
      })
      .where(eq(playerProfiles.id, player1Id));

    // Update player 2 rating (including bots) - bots ALWAYS get rating changes
    if (player2Id) {
      const actualRatingChange2 = isBot ? Math.round(K * (score2 - expected2)) : ratingChange2;
      const newPlayer2Rating = Math.max(100, player2Rating + actualRatingChange2);
      
      await db.update(playerProfiles)
        .set({
          rating: newPlayer2Rating,
          gamesPlayed: sql`${playerProfiles.gamesPlayed} + 1`,
          gamesWon: winnerId === player2Id ? sql`${playerProfiles.gamesWon} + 1` : playerProfiles.gamesWon,
          updatedAt: sql`now()`
        })
        .where(eq(playerProfiles.id, player2Id));
      
      console.log(`📊 ${isBot ? 'Bot' : 'Player 2'} rating updated: ${player2Rating} → ${newPlayer2Rating} (${actualRatingChange2 > 0 ? '+' : ''}${actualRatingChange2})`);
    }

    // Record match - save bot rating changes too
    const actualRatingChange2 = isBot ? Math.round(K * (score2 - expected2)) : ratingChange2;
    
    await db.insert(matchHistory).values({
      player1Id,
      player2Id: player2Id || null,
      isBot,
      winnerId: winnerId || null,
      player1Rating,
      player2Rating: player2Rating,
      player1RatingChange: ratingChange1,
      player2RatingChange: actualRatingChange2,
      gameMode,
      movesPlayed,
      durationSeconds
    });

    res.json({
      success: true,
      ratingChange1,
      ratingChange2: isBot ? null : ratingChange2,
      newRating: newRating
    });
  });

  // Get player stats
  app.get("/api/player/stats/:deviceId", async (req, res) => {
    const { deviceId } = req.params;

    const profile = await db.select().from(playerProfiles)
      .where(eq(playerProfiles.deviceId, deviceId))
      .limit(1);

    if (profile.length === 0) {
      res.status(404).json({ message: "Profile not found" });
      return;
    }

    const recentMatches = await db.select().from(matchHistory)
      .where(eq(matchHistory.player1Id, profile[0].id))
      .orderBy(desc(matchHistory.createdAt))
      .limit(10);

    res.json({
      profile: profile[0],
      recentMatches
    });
  });

  // Submit daily score
  app.post("/api/daily-score", async (req, res) => {
    const { playerId, dailyDate, moves, timeSeconds } = req.body;

    // Check if already submitted today
    const existing = await db.select().from(dailyScores)
      .where(and(
        eq(dailyScores.playerId, playerId),
        eq(dailyScores.dailyDate, dailyDate)
      ))
      .limit(1);

    if (existing.length > 0) {
      return res.status(400).json({ error: "Score already submitted for today" });
    }

    const score = await db.insert(dailyScores).values({
      playerId,
      dailyDate,
      moves,
      timeSeconds
    }).returning();

    res.json(score[0]);
  });

  // Get player's best daily scores
  app.get("/api/player/:playerId/daily-scores", async (req, res) => {
    const { playerId } = req.params;
    const { limit = 10 } = req.query;

    const scores = await db.select().from(dailyScores)
      .where(eq(dailyScores.playerId, playerId))
      .orderBy(desc(dailyScores.dailyDate))
      .limit(Number(limit));

    res.json(scores);
  });

  // Search players by name
  app.get("/api/players/search", async (req, res) => {
    const { query } = req.query;
    if (!query || typeof query !== 'string') {
      return res.status(400).json({ error: "Query required" });
    }

    const players = await db.select({
      id: playerProfiles.id,
      playerName: playerProfiles.playerName,
      rating: playerProfiles.rating,
      gamesPlayed: playerProfiles.gamesPlayed,
      gamesWon: playerProfiles.gamesWon
    }).from(playerProfiles)
      .where(like(playerProfiles.playerName, `%${query}%`))
      .limit(20);

    res.json(players);
  });

  // Get public profile by ID
  app.get("/api/player/public/:playerId", async (req, res) => {
    const { playerId } = req.params;

    const profile = await db.select().from(playerProfiles)
      .where(eq(playerProfiles.id, playerId))
      .limit(1);

    if (profile.length === 0) {
      return res.status(404).json({ error: "Player not found" });
    }

    const recentMatches = await db.select().from(matchHistory)
      .where(eq(matchHistory.player1Id, playerId))
      .orderBy(desc(matchHistory.createdAt))
      .limit(10);

    const dailyScoresData = await db.select().from(dailyScores)
      .where(eq(dailyScores.playerId, playerId))
      .orderBy(desc(dailyScores.dailyDate))
      .limit(10);

    res.json({
      profile: profile[0],
      recentMatches,
      dailyScores: dailyScoresData
    });
  });

  // Send friend request
  app.post("/api/friends/request", async (req, res) => {
    const { requesterId, addresseeId } = req.body;

    if (requesterId === addresseeId) {
      return res.status(400).json({ error: "Cannot add yourself as friend" });
    }

    // Check if friendship already exists
    const existing = await db.select().from(friendships)
      .where(or(
        and(eq(friendships.requesterId, requesterId), eq(friendships.addresseeId, addresseeId)),
        and(eq(friendships.requesterId, addresseeId), eq(friendships.addresseeId, requesterId))
      ))
      .limit(1);

    if (existing.length > 0) {
      return res.status(400).json({ error: "Friend request already exists" });
    }

    const friendship = await db.insert(friendships).values({
      requesterId,
      addresseeId,
      status: "pending"
    }).returning();

    res.json(friendship[0]);
  });

  // Accept/reject friend request
  app.put("/api/friends/:friendshipId", async (req, res) => {
    const { friendshipId } = req.params;
    const { status } = req.body;

    if (!["accepted", "rejected"].includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }

    const updated = await db.update(friendships)
      .set({ status, updatedAt: sql`now()` })
      .where(eq(friendships.id, friendshipId))
      .returning();

    res.json(updated[0]);
  });

  // Get friends list
  app.get("/api/player/:playerId/friends", async (req, res) => {
    const { playerId } = req.params;

    const friendsList = await db.select().from(friendships)
      .where(and(
        or(
          eq(friendships.requesterId, playerId),
          eq(friendships.addresseeId, playerId)
        ),
        eq(friendships.status, "accepted")
      ));

    // Get friend profiles
    const friendIds = friendsList.map(f => 
      f.requesterId === playerId ? f.addresseeId : f.requesterId
    );

    if (friendIds.length === 0) {
      return res.json([]);
    }

    const friends = await db.select({
      id: playerProfiles.id,
      playerName: playerProfiles.playerName,
      rating: playerProfiles.rating,
      gamesPlayed: playerProfiles.gamesPlayed,
      gamesWon: playerProfiles.gamesWon
    }).from(playerProfiles)
      .where(sql`${playerProfiles.id} = ANY(ARRAY[${sql.join(friendIds.map(id => sql`${id}`), sql`, `)}])`);

    res.json(friends);
  });

  // Get pending friend requests
  app.get("/api/player/:playerId/friend-requests", async (req, res) => {
    const { playerId } = req.params;

    const requests = await db.select().from(friendships)
      .where(and(
        eq(friendships.addresseeId, playerId),
        eq(friendships.status, "pending")
      ));

    // Get requester profiles
    const requesterIds = requests.map(r => r.requesterId);

    if (requesterIds.length === 0) {
      return res.json([]);
    }

    const requesters = await db.select({
      id: playerProfiles.id,
      playerName: playerProfiles.playerName,
      rating: playerProfiles.rating
    }).from(playerProfiles)
      .where(sql`${playerProfiles.id} = ANY(ARRAY[${sql.join(requesterIds.map(id => sql`${id}`), sql`, `)}])`);

    const enrichedRequests = requests.map(request => ({
      ...request,
      requester: requesters.find(r => r.id === request.requesterId)
    }));

    res.json(enrichedRequests);
  });

  // Send a message to a friend
  app.post("/api/messages", async (req, res) => {
    const { senderId, receiverId, content } = req.body;

    if (!senderId || !receiverId || !content) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const message = await db.insert(messages).values({
      senderId,
      receiverId,
      content,
      sentAt: sql`now()`
    }).returning();

    res.json(message[0]);
  });

  // Get inbox messages for a player
  app.get("/api/player/:playerId/inbox", async (req, res) => {
    const { playerId } = req.params;

    try {
      const inbox = await db.select({
        id: messages.id,
        senderId: messages.senderId,
        receiverId: messages.receiverId,
        content: messages.content,
        isRead: messages.isRead,
        createdAt: messages.createdAt,
        sender: {
          id: playerProfiles.id,
          playerName: playerProfiles.playerName,
          rating: playerProfiles.rating
        }
      })
        .from(messages)
        .leftJoin(playerProfiles, eq(messages.senderId, playerProfiles.id))
        .where(eq(messages.receiverId, playerId))
        .orderBy(desc(messages.createdAt));

      res.json(inbox);
    } catch (error) {
      console.error('Error loading inbox:', error);
      res.json([]);
    }
  });

  // Get unread message count
  app.get("/api/player/:playerId/unread-count", async (req, res) => {
    const { playerId } = req.params;

    try {
      const result = await db.select({ count: sql<number>`count(*)` })
        .from(messages)
        .where(and(
          eq(messages.receiverId, playerId),
          eq(messages.isRead, false)
        ));

      res.json({ count: result[0]?.count || 0 });
    } catch (error) {
      console.error('Error loading unread count:', error);
      res.json({ count: 0 });
    }
  });

  // Mark message as read
  app.put("/api/messages/:messageId/read", async (req, res) => {
    const { messageId } = req.params;

    try {
      const updated = await db.update(messages)
        .set({ isRead: true })
        .where(eq(messages.id, messageId))
        .returning();

      res.json(updated[0]);
    } catch (error) {
      console.error('Error marking message as read:', error);
      res.status(500).json({ error: 'Failed to mark message as read' });
    }
  });

  // Get all bot profiles
  app.get("/api/bots/profiles", async (req, res) => {
    try {
      const bots = await db.select()
        .from(playerProfiles)
        .where(like(playerProfiles.deviceId, 'bot_level_%'))
        .orderBy(asc(playerProfiles.deviceId));

      res.json(bots);
    } catch (error) {
      console.error('Error fetching bot profiles:', error);
      res.status(500).json({ error: 'Failed to fetch bot profiles' });
    }
  });

  return httpServer;
}