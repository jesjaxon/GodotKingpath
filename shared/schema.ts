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

export const leaderboardScores = pgTable("leaderboard_scores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  levelId: varchar("level_id").notNull(),
  playerName: text("player_name").notNull(),
  moves: integer("moves").notNull(),
  timeSeconds: integer("time_seconds").notNull(),
  createdAt: text("created_at").notNull().default(sql`now()`),
});

export const gameRooms = pgTable("game_rooms", {
  id: varchar("id").primaryKey(), // Room code like "RUBY30"
  hostId: varchar("host_id").notNull(),
  guestId: varchar("guest_id"),
  hostInstanceId: varchar("host_instance_id"), // Which server instance has the host WebSocket
  guestInstanceId: varchar("guest_instance_id"), // Which server instance has the guest WebSocket
  createdAt: text("created_at").notNull().default(sql`now()`),
  lastActivityAt: text("last_activity_at").notNull().default(sql`now()`),
});

export const roomMessages = pgTable("room_messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  roomId: varchar("room_id").notNull(),
  targetInstanceId: varchar("target_instance_id").notNull(), // Which instance should receive this
  messageType: text("message_type").notNull(),
  payload: json("payload"),
  processed: boolean("processed").notNull().default(false),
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
  isDaily: boolean("is_daily").notNull().default(false),
  dailyDate: text("daily_date"), // Format: YYYY-MM-DD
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

export const insertLeaderboardScoreSchema = createInsertSchema(leaderboardScores).omit({
  id: true,
  createdAt: true,
});

export const insertGameRoomSchema = createInsertSchema(gameRooms).omit({
  createdAt: true,
  lastActivityAt: true,
});

export const insertRoomMessageSchema = createInsertSchema(roomMessages).omit({
  id: true,
  createdAt: true,
  processed: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertGameAttempt = z.infer<typeof insertGameAttemptSchema>;
export type GameAttempt = typeof gameAttempts.$inferSelect;
export type InsertLevel = z.infer<typeof insertLevelSchema>;
export type Level = typeof levels.$inferSelect;
export type InsertLeaderboardScore = z.infer<typeof insertLeaderboardScoreSchema>;
export type LeaderboardScore = typeof leaderboardScores.$inferSelect;
export type InsertGameRoom = z.infer<typeof insertGameRoomSchema>;
export type GameRoom = typeof gameRooms.$inferSelect;
export type InsertRoomMessage = z.infer<typeof insertRoomMessageSchema>;
export type RoomMessage = typeof roomMessages.$inferSelect;
