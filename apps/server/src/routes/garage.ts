import { Hono } from "hono";
import { conditionOf, parseRepairRequest, repairAll } from "@redline/shared";
import type { AppEnv } from "../env";
import { requireUser } from "../auth/session";
import { loadGarage, loadGarageReport, wearRow } from "../db/garage";
import { balanceOf, ledgerRow } from "../db/ledger";

// The live garage, mounted at /api/garage: the car check reads it and fixes worn cars before going live.
// Both routes need a signed-in user. Prices are worked out here, never taken from the browser.

export const garageRoutes = new Hono<AppEnv>();

// GET /api/garage → GarageReport { balance, cars }
garageRoutes.get("/", requireUser, async (c) => c.json(await loadGarageReport(c.env.DB, c.get("userId"))));

// POST /api/garage/repair { carId, services } → GarageReport after the fix
garageRoutes.post("/repair", requireUser, async (c) => {
  const req = parseRepairRequest(await c.req.json().catch(() => null));
  if (!req) return c.json({ error: "badRequest" }, 400);
  const db = c.env.DB;
  const userId = c.get("userId");
  const [balance, garage] = await Promise.all([balanceOf(db, userId, "CR"), loadGarage(db, userId)]);

  // The jobs through the shop's own rules as one bill (FIX BOTH: both parts 20% off). Null: not offered or can't pay.
  const done = repairAll(balance, garage, req.carId, req.services);
  if (!done) return c.json({ error: "cantAfford" }, 409);

  // Money and health together, all or nothing. The fix is wear below zero (see wearRow).
  const before = conditionOf(garage, req.carId);
  const after = conditionOf(done.garage, req.carId);
  const now = Date.now();
  await db.batch([
    ledgerRow(db, { userId, currency: "CR", amount: done.credits - balance, reason: "repair", ref: req.carId }, now),
    wearRow(db, userId, req.carId, { engine: before.engineHealth - after.engineHealth, tires: before.tireHealth - after.tireHealth }, now),
  ]);
  return c.json(await loadGarageReport(db, userId));
});
