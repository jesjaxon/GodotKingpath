import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertGameAttemptSchema } from "@shared/schema";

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

  return httpServer;
}
