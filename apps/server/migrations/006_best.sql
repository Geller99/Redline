-- V2 P6: Beat My Run. One row per finished try at someone's best link (/bmr/havoc), checked by the server.
-- A try races the owner's best live ¼ mile run as it stood then: race_id + seat point at that run, so the
-- try can be replayed later even after the owner sets a quicker one. No money, no wear, no rank.

CREATE TABLE best_runs (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE, -- whose best was raced
  race_id TEXT NOT NULL, -- the owner's run it raced (race_entries race_id + seat)
  seat INTEGER NOT NULL,
  user_id TEXT REFERENCES users (id) ON DELETE SET NULL, -- the driver; null: a guest (or a deleted account)
  name TEXT NOT NULL, -- the name shown to the owner: the guest's, or the account's at the time
  car_id TEXT NOT NULL,
  time_s REAL, -- the server's own replay of the taps; null: didn't finish
  best_s REAL NOT NULL, -- the time it raced against
  beat INTEGER NOT NULL, -- 1: quicker than best_s
  taps TEXT NOT NULL, -- the tap log as JSON
  created_at INTEGER NOT NULL,
  bonus_user_id TEXT REFERENCES users (id) ON DELETE SET NULL -- a guest who signed up after this run and got the bonus
);
CREATE INDEX best_runs_owner ON best_runs (owner_id, created_at); -- tries per hour, and the owner's replays
