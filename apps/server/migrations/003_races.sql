-- V2 P3: every live race is saved, with its seed and every accepted tap, so the server can replay it
-- and a phone can re-simulate it later (feed replays, videos). Ranks are worked out from these rows.
-- Named 003 (not 0003) so it sorts after 002_v2.sql: wrangler applies migrations in file-name order.

-- One row per finished live race.
CREATE TABLE races (
  id TEXT PRIMARY KEY, -- room code + start time ('48217-1797481902104'): unique even when a code is reused
  room_code TEXT NOT NULL,
  round INTEGER NOT NULL, -- 1 for the room's first race, 2 after a rematch...
  seed TEXT NOT NULL,
  finish_m REAL NOT NULL,
  difficulty TEXT NOT NULL,
  tier TEXT NOT NULL,
  stake INTEGER NOT NULL,
  currency TEXT NOT NULL, -- 'CR' for now
  winner_seat INTEGER, -- null: nobody won, both stakes went back (doesn't count for rank)
  forfeit INTEGER NOT NULL, -- 1: decided by a driver leaving mid-race
  margin_m REAL NOT NULL,
  started_at INTEGER NOT NULL, -- server ms the countdown began
  ended_at INTEGER NOT NULL
);
CREATE INDEX races_ended ON races (ended_at);

-- One row per driver per race.
CREATE TABLE race_entries (
  race_id TEXT NOT NULL REFERENCES races (id) ON DELETE CASCADE,
  seat INTEGER NOT NULL,
  user_id TEXT REFERENCES users (id) ON DELETE SET NULL, -- a deleted account leaves the race for the other driver
  car_id TEXT NOT NULL,
  engine REAL NOT NULL, -- the car's condition at the start
  tires REAL NOT NULL,
  time_s REAL, -- null: didn't finish (or forfeited)
  won INTEGER NOT NULL, -- 1 or 0
  vs_crew INTEGER NOT NULL DEFAULT 0, -- 1: the other car was a crew driver (P7)
  taps TEXT NOT NULL, -- the accepted tap log as JSON: [{ "t": -0.41, "type": "launch" }, ...]
  PRIMARY KEY (race_id, seat)
);
CREATE INDEX race_entries_user ON race_entries (user_id, car_id);

-- When each car was last repaired: the car check counts the races it's run since.
ALTER TABLE garage ADD COLUMN repaired_at INTEGER; -- null: never repaired
