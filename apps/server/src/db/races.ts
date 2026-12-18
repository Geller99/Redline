import { RANK_WINDOW, type RaceRecord, type RankRace } from "@redline/shared";

// Saved live races. Every race is kept with its seed and tap logs: enough to replay it exactly.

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
        `INSERT INTO race_entries (race_id, seat, user_id, car_id, engine, tires, time_s, won, taps)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)`,
      )
      .bind(r.id, seat, e.playerId, e.carId, e.condition.engineHealth, e.condition.tireHealth, e.timeS, e.won ? 1 : 0, JSON.stringify(e.taps)),
  ),
];

type RankRow = { readonly won: number; readonly vs_crew: number };

// A driver's last 20 counted races (somebody won), oldest first: what rankStanding takes.
export const loadRankRaces = async (db: D1Database, userId: string): Promise<RankRace[]> => {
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
