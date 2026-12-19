import { TOP_RIVALS, rankStanding, streakOf, winPct, type HeadToHead, type ProfileStats, type RivalRow } from "@redline/shared";
import { loadRankRaces } from "./races";

// Follows and the numbers on a profile, all worked out from saved races (offline races never count).

const QUARTER_M = 402.336;
const STREAK_LOOKBACK = 50; // a streak longer than 50 shows as W50, which is fine

// ── Follows: one-way, no notifications ──

export const follow = async (db: D1Database, followerId: string, followeeId: string): Promise<void> => {
  await db
    .prepare("INSERT INTO follows (follower_id, followee_id, created_at) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING")
    .bind(followerId, followeeId, Date.now())
    .run();
};

export const unfollow = async (db: D1Database, followerId: string, followeeId: string): Promise<void> => {
  await db.prepare("DELETE FROM follows WHERE follower_id = ?1 AND followee_id = ?2").bind(followerId, followeeId).run();
};

export const followerCount = async (db: D1Database, userId: string): Promise<number> =>
  (await db.prepare("SELECT COUNT(*) AS n FROM follows WHERE followee_id = ?1").bind(userId).first<{ n: number }>())?.n ?? 0;

export const isFollowing = async (db: D1Database, followerId: string, followeeId: string): Promise<boolean> =>
  (await db.prepare("SELECT 1 FROM follows WHERE follower_id = ?1 AND followee_id = ?2").bind(followerId, followeeId).first()) !== null;

// ── The time-slip card: BEST ¼ · WIN · RACES · STREAK ──

export const loadStats = async (db: D1Database, userId: string): Promise<ProfileStats> => {
  const [totals, recent] = await Promise.all([
    db
      .prepare(
        `SELECT COUNT(*) AS races, COALESCE(SUM(e.won), 0) AS wins,
           MIN(CASE WHEN ABS(r.finish_m - ?2) < 0.01 THEN e.time_s END) AS best
         FROM race_entries e JOIN races r ON r.id = e.race_id
         WHERE e.user_id = ?1 AND r.winner_seat IS NOT NULL`,
      )
      .bind(userId, QUARTER_M)
      .first<{ races: number; wins: number; best: number | null }>(),
    db
      .prepare(
        `SELECT e.won FROM race_entries e JOIN races r ON r.id = e.race_id
         WHERE e.user_id = ?1 AND r.winner_seat IS NOT NULL ORDER BY r.ended_at DESC LIMIT ?2`,
      )
      .bind(userId, STREAK_LOOKBACK)
      .all<{ won: number }>(),
  ]);
  const races = totals?.races ?? 0;
  return {
    bestQuarterS: totals?.best ?? null,
    winPct: winPct(totals?.wins ?? 0, races),
    races,
    streak: streakOf(recent.results.map((r) => r.won === 1)),
  };
};

// ── YOU VS JAY 4–3 ──

export const loadHeadToHead = async (db: D1Database, meId: string, themId: string): Promise<HeadToHead> => {
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS races, COALESCE(SUM(me.won), 0) AS wins
       FROM race_entries me
       JOIN race_entries them ON them.race_id = me.race_id AND them.seat <> me.seat
       JOIN races r ON r.id = me.race_id
       WHERE me.user_id = ?1 AND them.user_id = ?2 AND r.winner_seat IS NOT NULL`,
    )
    .bind(meId, themId)
    .first<{ races: number; wins: number }>();
  const wins = row?.wins ?? 0;
  return { wins, losses: (row?.races ?? 0) - wins };
};

// ── TOP RIVALS: who you've raced most (most recent first on a tie), each with their rank ──

export const loadRivals = async (db: D1Database, userId: string): Promise<RivalRow[]> => {
  const { results } = await db
    .prepare(
      `SELECT them.user_id AS id, u.name AS name, u.crew AS crew, COUNT(*) AS n, MAX(r.ended_at) AS last
       FROM race_entries me
       JOIN race_entries them ON them.race_id = me.race_id AND them.seat <> me.seat
       JOIN races r ON r.id = me.race_id
       JOIN users u ON u.id = them.user_id
       WHERE me.user_id = ?1 AND u.name IS NOT NULL
       GROUP BY them.user_id ORDER BY n DESC, last DESC LIMIT ?2`,
    )
    .bind(userId, TOP_RIVALS)
    .all<{ id: string; name: string; crew: string | null }>();
  // Each rival's rank from their own last 20 races (up to 10 small queries, in parallel).
  return Promise.all(results.map(async (r) => ({ id: r.id, name: r.name, crew: r.crew, rank: rankStanding(await loadRankRaces(db, r.id)).rank })));
};
