-- V2: accounts. A fresh reset: the old device-ID players, their credits and their garages are wiped.
-- Every table that belongs to a user is deleted with it (ON DELETE CASCADE), ready for "delete account".

DROP TABLE IF EXISTS garage; -- first: it points at players
DROP TABLE IF EXISTS players;

-- One row per driver. The name is null until a new account picks one.
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  name TEXT,
  name_key TEXT UNIQUE, -- the name in lowercase: two drivers can't both be "Havoc" and "HAVOC"
  created_at INTEGER NOT NULL -- ms since 1970
);

-- How a driver signs in. Email now; Discord and Phantom later are just more rows for the same user.
CREATE TABLE logins (
  method TEXT NOT NULL, -- 'email'
  subject TEXT NOT NULL, -- the email address (lowercased)
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (method, subject)
);
CREATE INDEX logins_user ON logins (user_id);

-- The latest code sent to each email, stored only as a hash, plus what the rate limits need.
CREATE TABLE login_codes (
  email TEXT PRIMARY KEY,
  code_hash TEXT, -- null once used
  expires_at INTEGER NOT NULL,
  wrong_tries INTEGER NOT NULL,
  last_sent_at INTEGER NOT NULL,
  window_start INTEGER NOT NULL, -- the hour the per-email count belongs to
  window_count INTEGER NOT NULL
);

-- Signed-in browsers. Only the hash of each cookie's token is kept: a leaked table can't sign anyone in.
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);

-- Every change of money, never a stored balance: a balance is the sum of a user's rows in one currency.
CREATE TABLE ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  currency TEXT NOT NULL, -- 'CR' for now
  amount INTEGER NOT NULL, -- + in, − out
  reason TEXT NOT NULL, -- 'signup', 'room'
  ref TEXT, -- what caused it: a room code
  created_at INTEGER NOT NULL
);
CREATE INDEX ledger_user ON ledger (user_id, currency);

-- Non-custodial wallets: only the public address, never a key. Empty until Phantom sign-in ships.
CREATE TABLE wallets (
  chain TEXT NOT NULL, -- 'solana'
  address TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (chain, address)
);
CREATE INDEX wallets_user ON wallets (user_id);

-- One row per driver per car they've raced live. A car with no row is fresh (100 / 100).
CREATE TABLE garage (
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  car_id TEXT NOT NULL,
  engine REAL NOT NULL, -- health, 0..100
  tires REAL NOT NULL,
  PRIMARY KEY (user_id, car_id)
);