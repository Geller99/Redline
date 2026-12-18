import type { Garage, GarageReport, Wear } from "@redline/shared";
import { balanceOf } from "./ledger";

// The server garage: engine and tire health per user per car. A car with no row is fresh (100 / 100).

type GarageRow = { readonly car_id: string; readonly engine: number; readonly tires: number };
type ReportRow = GarageRow & { readonly races: number };

// Rows → the same Garage shape the offline game uses: { carId: { engineHealth, tireHealth } }
export const loadGarage = async (db: D1Database, userId: string): Promise<Garage> => {
  const { results } = await db
    .prepare("SELECT car_id, engine, tires FROM garage WHERE user_id = ?1")
    .bind(userId)
    .all<GarageRow>();
  return Object.fromEntries(results.map((r) => [r.car_id, { engineHealth: r.engine, tireHealth: r.tires }]));
};

// What the car check needs: every car's condition, how many live races it's run since its last repair,
// and the balance to price the fixes against.
export const loadGarageReport = async (db: D1Database, userId: string): Promise<GarageReport> => {
  const [{ results }, balance] = await Promise.all([
    db
      .prepare(
        `SELECT g.car_id, g.engine, g.tires,
           (SELECT COUNT(*) FROM race_entries e JOIN races r ON r.id = e.race_id
            WHERE e.user_id = g.user_id AND e.car_id = g.car_id AND r.ended_at > COALESCE(g.repaired_at, 0)) AS races
         FROM garage g WHERE g.user_id = ?1`,
      )
      .bind(userId)
      .all<ReportRow>(),
    balanceOf(db, userId, "CR"),
  ]);
  const cars = Object.fromEntries(results.map((r) => [r.car_id, { engineHealth: r.engine, tireHealth: r.tires, racesSinceFix: r.races }]));
  return { balance, cars };
};

// Wear as a delta, prepared for a batch. First live race in this car: insert it worn from 100.
// After that: wear it down further. A repair is the same delta below zero (−30 tires puts 30% back),
// and it stamps repaired_at so the car check counts races from there. Health stays between 0 and 100.
export const wearRow = (db: D1Database, userId: string, carId: string, wear: Wear, now: number): D1PreparedStatement =>
  db
    .prepare(
      `INSERT INTO garage (user_id, car_id, engine, tires, repaired_at)
       VALUES (?1, ?2, min(100, max(0, 100 - ?3)), min(100, max(0, 100 - ?4)), CASE WHEN ?3 < 0 OR ?4 < 0 THEN ?5 END)
       ON CONFLICT (user_id, car_id) DO UPDATE SET
         engine = min(100, max(0, engine - ?3)),
         tires = min(100, max(0, tires - ?4)),
         repaired_at = CASE WHEN ?3 < 0 OR ?4 < 0 THEN ?5 ELSE repaired_at END`,
    )
    .bind(userId, carId, wear.engine, wear.tires, now);
