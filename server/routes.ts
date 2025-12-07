import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertGameAttemptSchema, insertLevelSchema, gameRooms, roomMessages } from "@shared/schema";
import { generateLevelName, calculateDifficulty } from "./level-names";
import { INSTANCE_ID } from "./game-rooms";
import { db } from "./db";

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
      const { gridSize, optimalMoves, seed } = req.body;
      const name = generateLevelName(gridSize, optimalMoves, seed);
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
    try {
      const { levelId } = req.params;
      const scores = await storage.getLeaderboardScores(levelId);
      res.json(scores);
    } catch (error) {
      console.error("Error fetching leaderboard:", error);
      res.status(500).json({ error: "Failed to fetch leaderboard" });
    }
  });

  return httpServer;
}

