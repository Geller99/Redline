import type { Garage, Wear } from "@redline/shared";

// The server garage: engine and tire health per user per car. A car with no row is fresh (100 / 100).

type GarageRow = { readonly car_id: string; readonly engine: number; readonly tires: number };

// Rows → the same Garage shape the offline game uses: { carId: { engineHealth, tireHealth } }
export const loadGarage = async (db: D1Database, userId: string): Promise<Garage> => {
  const { results } = await db
    .prepare("SELECT car_id, engine, tires FROM garage WHERE user_id = ?1")
    .bind(userId)
    .all<GarageRow>();
  return Object.fromEntries(results.map((r) => [r.car_id, { engineHealth: r.engine, tireHealth: r.tires }]));
};

// Wear as a delta, prepared for a batch. First live race in this car: insert it worn from 100.
// After that: wear it down further. A repair is the same delta below zero (−30 tires puts 30% back).
// Health stays between 0 and 100.
export const wearRow = (db: D1Database, userId: string, carId: string, wear: Wear): D1PreparedStatement =>
  db
    .prepare(
      `INSERT INTO garage (user_id, car_id, engine, tires) VALUES (?1, ?2, min(100, max(0, 100 - ?3)), min(100, max(0, 100 - ?4)))
       ON CONFLICT (user_id, car_id) DO UPDATE SET engine = min(100, max(0, engine - ?3)), tires = min(100, max(0, tires - ?4))`,
    )
    .bind(userId, carId, wear.engine, wear.tires);