import { type User, type InsertUser, type GameAttempt, type InsertGameAttempt, users, gameAttempts } from "@shared/schema";
import { randomUUID } from "crypto";
import type { InsertLevel, Level } from "@shared/schema";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  createGameAttempt(attempt: InsertGameAttempt): Promise<GameAttempt>;
  getGameAttempts(userId: string, limit?: number): Promise<GameAttempt[]>;
  getGameAttemptsByGridSize(userId: string, gridSize: number): Promise<GameAttempt[]>;

  // Level storage methods
  createLevel(level: InsertLevel): Promise<Level>;
  getAllLevels(): Promise<Level[]>;
  getLevelsByGridSize(gridSize: number): Promise<Level[]>;
  getLevelByName(name: string): Promise<Level | null>;
  incrementLevelPlayed(levelId: string): Promise<void>;
  incrementLevelCompleted(levelId: string): Promise<void>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private attempts: Map<string, GameAttempt>;
  private levels: Map<string, Level>; // Added for level storage

  constructor() {
    this.users = new Map();
    this.attempts = new Map();
    this.levels = new Map(); // Initialize levels map
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async createGameAttempt(attempt: InsertGameAttempt): Promise<GameAttempt> {
    const id = randomUUID();
    const gameAttempt: any = {
      ...attempt,
      id,
      createdAt: new Date().toISOString(),
    };
    this.attempts.set(id, gameAttempt);
    return gameAttempt;
  }

  async getGameAttempts(userId: string, limit = 50): Promise<GameAttempt[]> {
    return Array.from(this.attempts.values())
      .filter((a) => a.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async getGameAttemptsByGridSize(userId: string, gridSize: number): Promise<GameAttempt[]> {
    return Array.from(this.attempts.values())
      .filter((a) => a.userId === userId && a.gridSize === gridSize)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // Level storage methods implementation
  async createLevel(insertLevel: InsertLevel): Promise<Level> {
    const id = randomUUID();
    const level: Level = { 
      ...insertLevel, 
      id, 
      playedCount: 0, 
      completedCount: 0,
      createdAt: new Date().toISOString()
    };
    this.levels.set(id, level);
    return level;
  }

  async getAllLevels(): Promise<Level[]> {
    return Array.from(this.levels.values());
  }

  async getLevelsByGridSize(gridSize: number): Promise<Level[]> {
    return Array.from(this.levels.values()).filter((level) => level.gridSize === gridSize);
  }

  async getLevelByName(name: string): Promise<Level | null> {
    return Array.from(this.levels.values()).find((level) => level.name === name) || null;
  }

  async incrementLevelPlayed(levelId: string): Promise<void> {
    const level = this.levels.get(levelId);
    if (level) {
      level.playedCount = (level.playedCount || 0) + 1;
      this.levels.set(levelId, level);
    }
  }

  async incrementLevelCompleted(levelId: string): Promise<void> {
    const level = this.levels.get(levelId);
    if (level) {
      level.completedCount = (level.completedCount || 0) + 1;
      this.levels.set(levelId, level);
    }
  }
}

export const storage = new MemStorage();