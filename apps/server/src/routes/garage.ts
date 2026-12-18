import { Hono } from "hono";
import { conditionOf, parseRepairRequest, repair, type Repaired } from "@redline/shared";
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

  // Each job through the shop's own rules, one after another: null as soon as one can't be done or paid.
  // reduce<T>: the running value is a Repaired, or null once a job failed.
  const done = req.services.reduce<Repaired | null>(
    (acc, service) => (acc ? repair(acc.credits, acc.garage, req.carId, service) : null),
    { credits: balance, garage },
  );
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
