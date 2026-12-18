import { Hono } from "hono";
import { parseRankingDistance } from "@redline/shared";
import type { AppEnv } from "../env";
import { requireUser } from "../auth/session";
import { loadRankings } from "../db/races";

// RANKINGS, mounted at /api/rankings: QUICKEST TODAY at one distance, with your own row.

export const rankingRoutes = new Hono<AppEnv>();

// GET /api/rankings/:distance → Rankings   (distance: eighth · quarter · half)
rankingRoutes.get("/:distance", requireUser, async (c) => {
  const distance = parseRankingDistance(c.req.param("distance"));
  if (!distance) return c.json({ error: "not_found" }, 404);
  return c.json(await loadRankings(c.env.DB, distance, c.get("userId"), Date.now()));
});
