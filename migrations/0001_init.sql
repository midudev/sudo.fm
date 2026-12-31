-- All-time counters per track. Read by the ranking (/api/next) and /admin.
CREATE TABLE track_stats (
  track_id TEXT PRIMARY KEY,
  impressions INTEGER NOT NULL DEFAULT 0,
  starts INTEGER NOT NULL DEFAULT 0,
  sessions INTEGER NOT NULL DEFAULT 0,
  valid_plays INTEGER NOT NULL DEFAULT 0,
  listen_seconds REAL NOT NULL DEFAULT 0,
  skips_10 INTEGER NOT NULL DEFAULT 0,
  skips_30 INTEGER NOT NULL DEFAULT 0,
  completions INTEGER NOT NULL DEFAULT 0,
  replays INTEGER NOT NULL DEFAULT 0,
  -- Current number of likes (kept in sync with track_likes).
  likes INTEGER NOT NULL DEFAULT 0,
  -- Total unlike actions.
  unlikes INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

-- Same counters bucketed per UTC hour ('YYYY-MM-DDTHH'), for the last 24 h,
-- 7 days vs. previous 7 days and daily charts. Here likes/unlikes are actions.
CREATE TABLE track_stats_hourly (
  track_id TEXT NOT NULL,
  hour TEXT NOT NULL,
  impressions INTEGER NOT NULL DEFAULT 0,
  starts INTEGER NOT NULL DEFAULT 0,
  sessions INTEGER NOT NULL DEFAULT 0,
  valid_plays INTEGER NOT NULL DEFAULT 0,
  listen_seconds REAL NOT NULL DEFAULT 0,
  skips_10 INTEGER NOT NULL DEFAULT 0,
  skips_30 INTEGER NOT NULL DEFAULT 0,
  completions INTEGER NOT NULL DEFAULT 0,
  replays INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  unlikes INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (track_id, hour)
) WITHOUT ROWID;

CREATE INDEX idx_track_stats_hourly_hour ON track_stats_hourly (hour);

-- Who liked what. listener_hash = HMAC-SHA256(LISTENER_SECRET, browser id):
-- the raw browser id is never stored. The primary key prevents duplicates.
CREATE TABLE track_likes (
  listener_hash TEXT NOT NULL,
  track_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (listener_hash, track_id)
) WITHOUT ROWID;

CREATE INDEX idx_track_likes_track ON track_likes (track_id);
