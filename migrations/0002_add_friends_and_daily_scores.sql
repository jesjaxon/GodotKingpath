
-- Create daily_scores table
CREATE TABLE IF NOT EXISTS daily_scores (
  id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id VARCHAR NOT NULL,
  daily_date TEXT NOT NULL,
  moves INTEGER NOT NULL,
  time_seconds INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT now(),
  UNIQUE(player_id, daily_date)
);

-- Create friendships table
CREATE TABLE IF NOT EXISTS friendships (
  id VARCHAR PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id VARCHAR NOT NULL,
  addressee_id VARCHAR NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL DEFAULT now(),
  updated_at TEXT NOT NULL DEFAULT now(),
  UNIQUE(requester_id, addressee_id)
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_daily_scores_player ON daily_scores(player_id);
CREATE INDEX IF NOT EXISTS idx_daily_scores_date ON daily_scores(daily_date);
CREATE INDEX IF NOT EXISTS idx_friendships_requester ON friendships(requester_id);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee ON friendships(addressee_id);
CREATE INDEX IF NOT EXISTS idx_friendships_status ON friendships(status);
