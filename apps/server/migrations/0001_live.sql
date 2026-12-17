-- Live play money and the server garage. Every row is keyed by the player's device ID until accounts exist.

-- One row per player: name and live credits.
CREATE TABLE players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  credits INTEGER NOT NULL,
  created_at INTEGER NOT NULL -- ms since 1970
);

-- One row per player per car they've raced live. A car with no row is fresh (100 / 100).
CREATE TABLE garage (
  player_id TEXT NOT NULL REFERENCES players (id),
  car_id TEXT NOT NULL,
  engine REAL NOT NULL, -- health, 0..100
  tires REAL NOT NULL,
  PRIMARY KEY (player_id, car_id)
);