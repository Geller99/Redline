import { DIFFICULTIES, parseTaps, type Difficulty, type FeedDriver, type RaceReplay, type ReplayDriver } from "@redline/shared";
import { isFollowing } from "./social";

// Feed replays: a saved race (or a try at someone's best link) with every tap, so the phone can re-simulate it.

const GONE = "Ex-driver"; // a deleted account's side of an old race (as ON THE STRIP shows it)

type EntryRow = {
  readonly seat: number;
  readonly user_id: string | null;
  readonly name: string | null;
  readonly crew: string | null; // a crew driver's tag
  readonly ai: string | null; // a crew seat: the AI level it drove at
  readonly car_id: string;
  readonly engine: number;
  readonly tires: number;
  readonly time_s: number | null;
  readonly taps: string;
};

type RaceRow = { readonly id: string; readonly seed: string; readonly finish_m: number; readonly difficulty: string; readonly ended_at: number };

// One driver as the replay shows them: + FOLLOW only for someone else with an account.
const replayDriver = async (db: D1Database, viewerId: string, row: EntryRow, name = row.name): Promise<ReplayDriver | null> => {
  const taps = parseTaps(JSON.parse(row.taps));
  if (!taps) return null;
  const id = row.user_id && row.name ? row.user_id : null;
  const driver: FeedDriver = { id, name: name ?? GONE, crew: row.crew };
  const following = id && id !== viewerId ? await isFollowing(db, viewerId, id) : null;
  const ai = row.ai !== null && row.ai in DIFFICULTIES ? (row.ai as Difficulty) : null; // a crew car replays as the same AI
  return { driver, carId: row.car_id, condition: { engineHealth: row.engine, tireHealth: row.tires }, taps, timeS: row.time_s, following, ...(ai && { ai }) };
};

const loadEntries = async (db: D1Database, raceId: string): Promise<EntryRow[]> =>
  (
    await db
      .prepare(
        `SELECT e.seat, e.user_id, u.name, u.crew, e.ai, e.car_id, e.engine, e.tires, e.time_s, e.taps
         FROM race_entries e LEFT JOIN users u ON u.id = e.user_id WHERE e.race_id = ?1 ORDER BY e.seat`,
      )
      .bind(raceId)
      .all<EntryRow>()
  ).results;

const loadRace = (db: D1Database, raceId: string): Promise<RaceRow | null> =>
  db.prepare("SELECT id, seed, finish_m, difficulty, ended_at FROM races WHERE id = ?1").bind(raceId).first<RaceRow>();

// A live race from ON THE STRIP, winner and loser in seat order. Null: no such race.
export const loadRaceReplay = async (db: D1Database, raceId: string, viewerId: string): Promise<RaceReplay | null> => {
  const [race, entries] = await Promise.all([loadRace(db, raceId), loadEntries(db, raceId)]);
  if (!race || entries.length !== 2) return null;
  const [a, b] = await Promise.all(entries.map((e) => replayDriver(db, viewerId, e)));
  if (!a || !b) return null;
  return { id: race.id, kind: "race", at: race.ended_at, finishM: race.finish_m, difficulty: race.difficulty as RaceReplay["difficulty"], seed: race.seed, drivers: [a, b] };
};

type TryRow = {
  readonly id: string;
  readonly owner_id: string;
  readonly race_id: string;
  readonly seat: number;
  readonly user_id: string | null;
  readonly name: string;
  readonly car_id: string;
  readonly time_s: number | null;
  readonly taps: string;
  readonly created_at: number;
};

// A try at a best link: the driver first (fresh car), then the owner's run it raced (the ghost).
// Only the owner and whoever made the try may watch it. Null: no such try, or not yours to see.
export const loadBestReplay = async (db: D1Database, runId: string, viewerId: string): Promise<RaceReplay | null> => {
  const run = await db
    .prepare("SELECT id, owner_id, race_id, seat, user_id, name, car_id, time_s, taps, created_at FROM best_runs WHERE id = ?1")
    .bind(runId)
    .first<TryRow>();
  if (!run || (viewerId !== run.owner_id && viewerId !== run.user_id)) return null;
  const [race, entries] = await Promise.all([loadRace(db, run.race_id), loadEntries(db, run.race_id)]);
  const ghostRow = entries.find((e) => e.seat === run.seat);
  if (!race || !ghostRow) return null;
  const tryRow: EntryRow = { seat: 0, user_id: run.user_id, name: run.name, crew: null, ai: null, car_id: run.car_id, engine: 100, tires: 100, time_s: run.time_s, taps: run.taps };
  const [you, ghost] = await Promise.all([replayDriver(db, viewerId, tryRow, run.name), replayDriver(db, viewerId, ghostRow)]);
  if (!you || !ghost) return null;
  return { id: run.id, kind: "best", at: run.created_at, finishM: race.finish_m, difficulty: race.difficulty as RaceReplay["difficulty"], seed: `best-${run.id}`, drivers: [you, ghost] };
};
