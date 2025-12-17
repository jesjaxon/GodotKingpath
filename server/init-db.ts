
import { db } from "./db";
import { sql } from "drizzle-orm";

async function initDatabase() {
  try {
    console.log("Creating grid-specific levels tables...");
    
    // Create 4x4 levels table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS levels_4x4 (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL UNIQUE,
        board_state JSON NOT NULL,
        start_pos JSON NOT NULL,
        optimal_moves INTEGER NOT NULL,
        difficulty INTEGER NOT NULL,
        played_count INTEGER NOT NULL DEFAULT 0,
        completed_count INTEGER NOT NULL DEFAULT 0,
        is_daily BOOLEAN NOT NULL DEFAULT false,
        daily_date TEXT,
        created_at TEXT NOT NULL DEFAULT now()
      )
    `);
    console.log("✅ Created levels_4x4 table");

    // Create 6x6 levels table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS levels_6x6 (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL UNIQUE,
        board_state JSON NOT NULL,
        start_pos JSON NOT NULL,
        optimal_moves INTEGER NOT NULL,
        difficulty INTEGER NOT NULL,
        played_count INTEGER NOT NULL DEFAULT 0,
        completed_count INTEGER NOT NULL DEFAULT 0,
        is_daily BOOLEAN NOT NULL DEFAULT false,
        daily_date TEXT,
        created_at TEXT NOT NULL DEFAULT now()
      )
    `);
    console.log("✅ Created levels_6x6 table");

    // Create 8x8 levels table
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS levels_8x8 (
        id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL UNIQUE,
        board_state JSON NOT NULL,
        start_pos JSON NOT NULL,
        optimal_moves INTEGER NOT NULL,
        difficulty INTEGER NOT NULL,
        played_count INTEGER NOT NULL DEFAULT 0,
        completed_count INTEGER NOT NULL DEFAULT 0,
        is_daily BOOLEAN NOT NULL DEFAULT false,
        daily_date TEXT,
        created_at TEXT NOT NULL DEFAULT now()
      )
    `);
    console.log("✅ Created levels_8x8 table");

    console.log("✅ Database initialization complete!");
    process.exit(0);
  } catch (error) {
    console.error("❌ Database initialization failed:", error);
    process.exit(1);
  }
}

initDatabase();
