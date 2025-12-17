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

export const playerProfiles = pgTable("player_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  deviceId: text("device_id").notNull().unique(), // Browser fingerprint or localStorage ID
  playerName: text("player_name"), // Optional, can be set later
  rating: integer("rating").notNull().default(500), // ELO-style rating
  gamesPlayed: integer("games_played").notNull().default(0),
  gamesWon: integer("games_won").notNull().default(0),
  createdAt: text("created_at").notNull().default(sql`now()`),
  updatedAt: text("updated_at").notNull().default(sql`now()`),
});

export const matchHistory = pgTable("match_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  player1Id: varchar("player1_id").notNull(),
  player2Id: varchar("player2_id"), // null if bot
  isBot: boolean("is_bot").notNull().default(false),
  winnerId: varchar("winner_id"),
  player1Rating: integer("player1_rating").notNull(),
  player2Rating: integer("player2_rating"),
  player1RatingChange: integer("player1_rating_change").notNull(),
  player2RatingChange: integer("player2_rating_change"),
  gameMode: text("game_mode").notNull(), // 'casual', 'conquest', 'hardcore'
  movesPlayed: integer("moves_played").notNull(),
  durationSeconds: integer("duration_seconds").notNull(),
  createdAt: text("created_at").notNull().default(sql`now()`),
});

export const dailyScores = pgTable("daily_scores", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  playerId: varchar("player_id").notNull(),
  dailyDate: text("daily_date").notNull(), // YYYY-MM-DD
  moves: integer("moves").notNull(),
  timeSeconds: integer("time_seconds").notNull(),
  createdAt: text("created_at").notNull().default(sql`now()`),
});

export const friendships = pgTable("friendships", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  requesterId: varchar("requester_id").notNull(),
  addresseeId: varchar("addressee_id").notNull(),
  status: text("status").notNull().default("pending"), // pending, accepted, rejected
  createdAt: text("created_at").notNull().default(sql`now()`),
  updatedAt: text("updated_at").notNull().default(sql`now()`),
});

export const messages = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  senderId: varchar("sender_id").notNull(),
  receiverId: varchar("receiver_id").notNull(),
  content: text("content").notNull(),
  isRead: boolean("is_read").notNull().default(false),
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

export const levels4x4 = pgTable("levels_4x4", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(),
  boardState: json("board_state").notNull(),
  startPos: json("start_pos").notNull(),
  optimalMoves: integer("optimal_moves").notNull(),
  difficulty: integer("difficulty").notNull(),
  playedCount: integer("played_count").notNull().default(0),
  completedCount: integer("completed_count").notNull().default(0),
  isDaily: boolean("is_daily").notNull().default(false),
  dailyDate: text("daily_date"),
  createdAt: text("created_at").notNull().default(sql`now()`),
});

export const levels6x6 = pgTable("levels_6x6", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(),
  boardState: json("board_state").notNull(),
  startPos: json("start_pos").notNull(),
  optimalMoves: integer("optimal_moves").notNull(),
  difficulty: integer("difficulty").notNull(),
  playedCount: integer("played_count").notNull().default(0),
  completedCount: integer("completed_count").notNull().default(0),
  isDaily: boolean("is_daily").notNull().default(false),
  dailyDate: text("daily_date"),
  createdAt: text("created_at").notNull().default(sql`now()`),
});

export const levels8x8 = pgTable("levels_8x8", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(),
  boardState: json("board_state").notNull(),
  startPos: json("start_pos").notNull(),
  optimalMoves: integer("optimal_moves").notNull(),
  difficulty: integer("difficulty").notNull(),
  playedCount: integer("played_count").notNull().default(0),
  completedCount: integer("completed_count").notNull().default(0),
  isDaily: boolean("is_daily").notNull().default(false),
  dailyDate: text("daily_date"),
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

export const insertLevel4x4Schema = createInsertSchema(levels4x4).omit({
  id: true,
  createdAt: true,
  playedCount: true,
  completedCount: true,
});

export const insertLevel6x6Schema = createInsertSchema(levels6x6).omit({
  id: true,
  createdAt: true,
  playedCount: true,
  completedCount: true,
});

export const insertLevel8x8Schema = createInsertSchema(levels8x8).omit({
  id: true,
  createdAt: true,
  playedCount: true,
  completedCount: true,
});

export const insertLeaderboardScoreSchema = createInsertSchema(leaderboardScores).omit({
  id: true,
  createdAt: true,
});

export const insertPlayerProfileSchema = createInsertSchema(playerProfiles).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMatchHistorySchema = createInsertSchema(matchHistory).omit({
  id: true,
  createdAt: true,
});

export const insertDailyScoreSchema = createInsertSchema(dailyScores).omit({
  id: true,
  createdAt: true,
});

export const insertFriendshipSchema = createInsertSchema(friendships).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertGameAttempt = z.infer<typeof insertGameAttemptSchema>;
export type GameAttempt = typeof gameAttempts.$inferSelect;
export type InsertLevel = z.infer<typeof insertLevelSchema>;
export type Level = typeof levels.$inferSelect;
export type InsertLevel4x4 = z.infer<typeof insertLevel4x4Schema>;
export type Level4x4 = typeof levels4x4.$inferSelect;
export type InsertLevel6x6 = z.infer<typeof insertLevel6x6Schema>;
export type Level6x6 = typeof levels6x6.$inferSelect;
export type InsertLevel8x8 = z.infer<typeof insertLevel8x8Schema>;
export type Level8x8 = typeof levels8x8.$inferSelect;
export type InsertLeaderboardScore = z.infer<typeof insertLeaderboardScoreSchema>;
export type LeaderboardScore = typeof leaderboardScores.$inferSelect;
export type InsertPlayerProfile = z.infer<typeof insertPlayerProfileSchema>;
export type PlayerProfile = typeof playerProfiles.$inferSelect;
export type InsertMatchHistory = z.infer<typeof insertMatchHistorySchema>;
export type MatchHistory = typeof matchHistory.$inferSelect;
export type InsertDailyScore = z.infer<typeof insertDailyScoreSchema>;
export type DailyScore = typeof dailyScores.$inferSelect;
export type InsertFriendship = z.infer<typeof insertFriendshipSchema>;
export type Friendship = typeof friendships.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;