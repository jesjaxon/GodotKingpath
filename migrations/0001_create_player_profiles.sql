
CREATE TABLE IF NOT EXISTS player_profiles (
  id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id TEXT NOT NULL UNIQUE,
  player_name TEXT,
  rating INTEGER NOT NULL DEFAULT 1000,
  games_played INTEGER NOT NULL DEFAULT 0,
  games_won INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT now(),
  updated_at TEXT NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS match_history (
  id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
  player1_id VARCHAR NOT NULL,
  player2_id VARCHAR,
  is_bot BOOLEAN NOT NULL DEFAULT false,
  winner_id VARCHAR,
  player1_rating INTEGER NOT NULL,
  player2_rating INTEGER,
  player1_rating_change INTEGER NOT NULL,
  player2_rating_change INTEGER,
  game_mode TEXT NOT NULL,
  moves_played INTEGER NOT NULL,
  duration_seconds INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT now()
);
