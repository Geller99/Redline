-- V2 P5: who has the game open right now, for "● 1,284 ONLINE" on the FEED tab.
-- Each driver's PlayerHub writes their row when a socket opens, refreshes it every 5 minutes while one
-- stays open, and deletes it when the last one closes. A row that stops being refreshed (a crash, or a deploy
-- that dropped the socket) stops counting after 15 minutes, so the count can't drift up forever.

CREATE TABLE online (
  user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  seen_at INTEGER NOT NULL -- last refresh, ms
);
CREATE INDEX online_seen ON online (seen_at);

-- "X just went broke" lines read the refill rows, newest first.
CREATE INDEX ledger_reason ON ledger (reason, created_at);
