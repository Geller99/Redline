import { LIVE_START_CREDITS, type Change, type Garage, type Joining } from "@redline/shared";

// The live database (D1): players' credits and their server garage. Only the room calls this.

type JoinRequest = { readonly playerId: string; readonly name: string; readonly carId: string };
type GarageRow = { readonly car_id: string; readonly engine: number; readonly tires: number };

// Everything the room needs to let a player in. A first-timer gets a row with the starting credits;
// a returning player just gets their name updated.
export const loadJoining = async (db: D1Database, j: JoinRequest): Promise<Joining> => {
  const player = await db
    .prepare(
      `INSERT INTO players (id, name, credits, created_at) VALUES (?1, ?2, ?3, ?4)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name
       RETURNING credits`,
    )
    .bind(j.playerId, j.name, LIVE_START_CREDITS, Date.now())
    .first<{ credits: number }>();
  const { results } = await db
    .prepare("SELECT car_id, engine, tires FROM garage WHERE player_id = ?1")
    .bind(j.playerId)
    .all<GarageRow>();
  // Rows → the same Garage shape the offline game uses: { carId: { engineHealth, tireHealth } }
  const garage: Garage = Object.fromEntries(results.map((r) => [r.car_id, { engineHealth: r.engine, tireHealth: r.tires }]));
  return { playerId: j.playerId, name: j.name, carId: j.carId, credits: player?.credits ?? LIVE_START_CREDITS, garage };
};

// A player's live credits, read-only. Someone who's never joined a room has the starting amount.
export const loadCredits = async (db: D1Database, playerId: string): Promise<number> => {
  const row = await db.prepare("SELECT credits FROM players WHERE id = ?1").bind(playerId).first<{ credits: number }>();
  return row?.credits ?? LIVE_START_CREDITS;
};

// Writes the room's money and wear changes as deltas, all in one transaction (all or nothing).
export const applyChanges = async (db: D1Database, changes: readonly Change[]): Promise<void> => {
  const statements = changes.flatMap((c) => {
    const credits = db.prepare("UPDATE players SET credits = credits + ?1 WHERE id = ?2").bind(c.credits, c.playerId);
    if (!c.wear) return [credits];
    const { engine, tires } = c.wear.wear;
    // First live race in this car: insert it worn from 100. After that: wear it down further.
    // A repair is the same delta below zero (−30 tires puts 30% back). Health stays between 0 and 100.
    const wear = db
      .prepare(
        `INSERT INTO garage (player_id, car_id, engine, tires) VALUES (?1, ?2, min(100, max(0, 100 - ?3)), min(100, max(0, 100 - ?4)))
         ON CONFLICT (player_id, car_id) DO UPDATE SET engine = min(100, max(0, engine - ?3)), tires = min(100, max(0, tires - ?4))`,
      )
      .bind(c.playerId, c.wear.carId, engine, tires);
    return [credits, wear];
  });
  if (statements.length > 0) await db.batch(statements);
};