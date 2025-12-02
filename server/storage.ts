import { db } from "./db";
import { users, gameAttempts, levels, leaderboardScores } from "@shared/schema";
import type { User, InsertUser, GameAttempt, InsertGameAttempt, Level, InsertLevel, InsertLeaderboardScore, LeaderboardScore } from "@shared/schema";
import { eq, desc, sql, and, asc } from "drizzle-orm";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  createGameAttempt(attempt: InsertGameAttempt): Promise<GameAttempt>;
  getGameAttempts(userId: string, limit?: number): Promise<GameAttempt[]>;
  getGameAttemptsByGridSize(userId: string, gridSize: number): Promise<GameAttempt[]>;

  createLevel(level: InsertLevel): Promise<Level>;
  getAllLevels(): Promise<Level[]>;
  getLevelsByGridSize(gridSize: number): Promise<Level[]>;
  getLevelByName(name: string): Promise<Level | null>;
  getLevelById(levelId: string): Promise<Level | null>;
  incrementLevelPlayed(levelId: string): Promise<void>;
  incrementLevelCompleted(levelId: string): Promise<void>;

  createLeaderboardScore(score: InsertLeaderboardScore): Promise<LeaderboardScore>;
  getLeaderboardForLevel(levelId: string, limit?: number): Promise<LeaderboardScore[]>;
  getTodaysDailyPuzzle(): Promise<Level | null>;
  createDailyPuzzle(levelData: InsertLevel, date: string): Promise<Level>;
}

export const storage: IStorage = {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  },

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user;
  },

  async createUser(user: InsertUser): Promise<User> {
    const [result] = await db.insert(users).values(user).returning();
    return result;
  },

  async createGameAttempt(attempt: InsertGameAttempt): Promise<GameAttempt> {
    const [result] = await db.insert(gameAttempts).values(attempt).returning();
    return result;
  },

  async getGameAttempts(userId: string, limit = 50): Promise<GameAttempt[]> {
    return await db.select().from(gameAttempts)
      .where(eq(gameAttempts.userId, userId))
      .orderBy(desc(gameAttempts.createdAt))
      .limit(limit);
  },

  async getGameAttemptsByGridSize(userId: string, gridSize: number): Promise<GameAttempt[]> {
    return await db.select().from(gameAttempts)
      .where(eq(gameAttempts.userId, userId))
      .orderBy(desc(gameAttempts.createdAt));
  },

  async createLevel(level: InsertLevel): Promise<Level> {
    try {
      const existing = await db.select().from(levels).where(eq(levels.name, level.name));
      if (existing.length > 0) {
        console.log("Level with name already exists, returning existing:", level.name);
        return existing[0];
      }

      const [result] = await db.insert(levels).values(level).returning();
      console.log("Level saved to database:", result.name);
      return result;
    } catch (error) {
      console.error("Error creating level:", error);
      throw error;
    }
  },

  async getAllLevels(): Promise<Level[]> {
    return await db.select().from(levels).orderBy(desc(levels.createdAt));
  },

  async getLevelsByGridSize(gridSize: number): Promise<Level[]> {
    return await db.select().from(levels)
      .where(eq(levels.gridSize, gridSize))
      .orderBy(desc(levels.createdAt));
  },

  async getLevelByName(name: string): Promise<Level | null> {
    const [level] = await db.select().from(levels).where(eq(levels.name, name));
    return level || null;
  },

  async getLevelById(levelId: string): Promise<Level | null> {
    const [level] = await db.select().from(levels).where(eq(levels.id, levelId));
    return level || null;
  },

  async incrementLevelPlayed(levelId: string): Promise<void> {
    await db.update(levels)
      .set({ playedCount: sql`${levels.playedCount} + 1` })
      .where(eq(levels.id, levelId));
  },

  async incrementLevelCompleted(levelId: string): Promise<void> {
    const level = await db.query.levels.findFirst({
      where: eq(levels.id, levelId)
    });
    if (level) {
      await db.update(levels)
        .set({ completedCount: level.completedCount + 1 })
        .where(eq(levels.id, levelId));
    }
  },

  async createLeaderboardScore(score: InsertLeaderboardScore): Promise<LeaderboardScore> {
    const [newScore] = await db.insert(leaderboardScores).values(score).returning();
    return newScore;
  },

  async getLeaderboardForLevel(levelId: string, limit = 100): Promise<LeaderboardScore[]> {
    return db.select()
      .from(leaderboardScores)
      .where(eq(leaderboardScores.levelId, levelId))
      .orderBy(asc(leaderboardScores.moves), asc(leaderboardScores.timeSeconds))
      .limit(limit);
  },

  async getTodaysDailyPuzzle(date?: string): Promise<Level | null> {
    const targetDate = date || new Date().toISOString().split('T')[0];
    const [level] = await db.select()
      .from(levels)
      .where(and(
        eq(levels.isDaily, true),
        eq(levels.dailyDate, targetDate)
      ))
      .limit(1);
    return level || null;
  },

  async createDailyPuzzle(levelData: InsertLevel, date: string): Promise<Level> {
    const [newLevel] = await db.insert(levels).values({
      ...levelData,
      isDaily: true,
      dailyDate: date,
      isPractice: true // Mark as available for practice play
    }).returning();
    return newLevel;
  }
};