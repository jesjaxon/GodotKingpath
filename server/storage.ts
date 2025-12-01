import { type User, type InsertUser, type GameAttempt, type InsertGameAttempt, users, gameAttempts } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  createGameAttempt(attempt: InsertGameAttempt): Promise<GameAttempt>;
  getGameAttempts(userId: string, limit?: number): Promise<GameAttempt[]>;
  getGameAttemptsByGridSize(userId: string, gridSize: number): Promise<GameAttempt[]>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private attempts: Map<string, GameAttempt>;

  constructor() {
    this.users = new Map();
    this.attempts = new Map();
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
}

export const storage = new MemStorage();
