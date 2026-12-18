-- V2 P4: follows. Following is one-way, with no notifications: a follow is just a row.

CREATE TABLE follows (
  follower_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE, -- who follows
  followee_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE, -- who they follow
  created_at INTEGER NOT NULL,
  PRIMARY KEY (follower_id, followee_id)
);
CREATE INDEX follows_followee ON follows (followee_id); -- follower counts

-- Profiles look races up from both drivers' side (you vs them, top rivals).
CREATE INDEX race_entries_race ON race_entries (race_id, user_id);
