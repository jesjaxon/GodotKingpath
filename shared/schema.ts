import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, boolean, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const gameAttempts = pgTable("game_attempts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  gridSize: integer("grid_size").notNull(), // 3, 4, 5, or 6
  moves: integer("moves").notNull(),
  timeSeconds: integer("time_seconds").notNull(),
  completed: boolean("completed").notNull(),
  optimalMoves: integer("optimal_moves"), // from solver
  path: json("path"), // Array of {row, col} positions
  createdAt: text("created_at").notNull().default(sql`now()`),
});

export const levels = pgTable("levels", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(),
  gridSize: integer("grid_size").notNull(),
  boardState: json("board_state").notNull(), // The generated board
  startPos: json("start_pos").notNull(), // Starting position
  optimalMoves: integer("optimal_moves").notNull(),
  difficulty: integer("difficulty").notNull(), // 1-5 rating
  playedCount: integer("played_count").notNull().default(0),
  completedCount: integer("completed_count").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`now()`),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export const insertGameAttemptSchema = createInsertSchema(gameAttempts).omit({
  id: true,
  createdAt: true,
});

export const insertLevelSchema = createInsertSchema(levels).omit({
  id: true,
  createdAt: true,
  playedCount: true,
  completedCount: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertGameAttempt = z.infer<typeof insertGameAttemptSchema>;
export type GameAttempt = typeof gameAttempts.$inferSelect;
export type InsertLevel = z.infer<typeof insertLevelSchema>;
export type Level = typeof levels.$inferSelect;
