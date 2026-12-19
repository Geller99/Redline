import {
  RANKINGS_LIMIT,
  RANK_WINDOW,
  placeRows,
  rankStanding,
  rankingMeters,
  utcDayStart,
  type RaceRecord,
  type RankRace,
  type RankingDistance,
  type RankingRow,
  type Rankings,
} from "@redline/shared";

// Saved live races. Every race is kept with its seed and tap logs: enough to replay it exactly.
// Ranks, profiles, the feed and RANKINGS are all read from these rows.

// A finished race as rows, prepared but not run: the room puts them in the same batch as the money
// the race moved, so the race and its ledger rows are saved together or not at all.
export const raceRows = (db: D1Database, r: RaceRecord): D1PreparedStatement[] => [
  db
    .prepare(
      `INSERT INTO races (id, room_code, round, seed, finish_m, difficulty, tier, stake, currency, winner_seat, forfeit, margin_m, started_at, ended_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)`,
    )
    .bind(
      r.id, r.roomCode, r.round, r.seed, r.settings.finishM, r.settings.difficulty, r.settings.tier, r.settings.stake, r.currency,
      r.winner, r.forfeit ? 1 : 0, r.marginM, r.startAt, r.endedAt,
    ),
  ...r.entries.map((e, seat) =>
    db
      .prepare(
        `INSERT INTO race_entries (race_id, seat, user_id, car_id, engine, tires, time_s, won, vs_crew, ai, taps)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`,
      )
      .bind(
        r.id, seat, e.playerId, e.carId, e.condition.engineHealth, e.condition.tireHealth, e.timeS, e.won ? 1 : 0,
        e.vsCrew ? 1 : 0, e.ai, JSON.stringify(e.taps),
      ),
  ),
];

type RankRow = { readonly won: number; readonly vs_crew: number };

// An admin account (users.admin = 1) is max level: its rank reads as 20 straight wins, so WANTED everywhere.
const ADMIN_RACES: readonly RankRace[] = Array.from({ length: RANK_WINDOW }, () => ({ won: true, vsCrew: false }));

// A driver's last 20 counted races (somebody won), oldest first: what rankStanding takes.
export const loadRankRaces = async (db: D1Database, userId: string): Promise<RankRace[]> => {
  const admin = await db.prepare("SELECT admin FROM users WHERE id = ?1").bind(userId).first<{ admin: number }>();
  if (admin?.admin === 1) return [...ADMIN_RACES];
  const { results } = await db
    .prepare(
      `SELECT e.won, e.vs_crew FROM race_entries e JOIN races r ON r.id = e.race_id
       WHERE e.user_id = ?1 AND r.winner_seat IS NOT NULL
       ORDER BY r.ended_at DESC LIMIT ?2`,
    )
    .bind(userId, RANK_WINDOW)
    .all<RankRow>();
  return results.reverse().map((row) => ({ won: row.won === 1, vsCrew: row.vs_crew === 1 })); // newest first → oldest first
};

// ── RANKINGS: QUICKEST TODAY ──

// Every driver's best live time today (since midnight UTC) at one distance. The same WHERE for all three
// queries below: ?1 = today's start, ?2 = the distance in metres. Unfinished runs have no time and don't count.
const TODAY_AT = `FROM race_entries e JOIN races r ON r.id = e.race_id JOIN users u ON u.id = e.user_id
  WHERE r.ended_at >= ?1 AND ABS(r.finish_m - ?2) < 0.01 AND e.time_s IS NOT NULL AND u.name IS NOT NULL`;

export const loadRankings = async (db: D1Database, distance: RankingDistance, youId: string, now: number): Promise<Rankings> => {
  const day = utcDayStart(now);
  const meters = rankingMeters(distance);
  const [top, yours] = await Promise.all([
    db
      .prepare(`SELECT e.user_id AS id, u.name AS name, u.crew AS crew, MIN(e.time_s) AS best ${TODAY_AT} GROUP BY e.user_id ORDER BY best ASC, e.user_id LIMIT ?3`)
      .bind(day, meters, RANKINGS_LIMIT)
      .all<{ id: string; name: string; crew: string | null; best: number }>(),
    db
      .prepare(`SELECT u.name AS name, MIN(e.time_s) AS best ${TODAY_AT} AND e.user_id = ?3`)
      .bind(day, meters, youId)
      .first<{ name: string | null; best: number | null }>(),
  ]);
  // Each driver's rank for the badge beside their name (their last 20 races, like everywhere else).
  const ranks = await Promise.all(top.results.map(async (r) => rankStanding(await loadRankRaces(db, r.id)).rank));
  const rows = placeRows(top.results.map((r, i) => ({ driver: { id: r.id, name: r.name, crew: r.crew, rank: ranks[i] }, timeS: r.best }))); // crew drivers rank like anyone

  // Your place: one more than the drivers quicker than you (only needed when you're past the list).
  let you: RankingRow | null = null;
  if (yours?.best != null && yours.name) {
    const listed = rows.find((r) => r.driver.id === youId);
    const quicker = listed
      ? listed.place - 1
      : ((await db
          .prepare(`SELECT COUNT(*) AS n FROM (SELECT MIN(e.time_s) AS best ${TODAY_AT} GROUP BY e.user_id) WHERE best < ?3`)
          .bind(day, meters, yours.best)
          .first<{ n: number }>())?.n ?? 0);
    const rank = listed?.driver.rank ?? rankStanding(await loadRankRaces(db, youId)).rank;
    you = { place: quicker + 1, driver: { id: youId, name: yours.name, crew: null, rank }, timeS: yours.best };
  }
  return { distance, rows, you };
};
