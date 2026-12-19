import { Hono, type Context } from "hono";
import { SEARCH_MS, canDriveId, parseOpenMatch, rankStanding, refillIfBroke } from "@redline/shared";
import type { AppEnv } from "../env";
import { requireUser } from "../auth/session";
import { balanceOf } from "../db/ledger";
import { loadRankRaces } from "../db/races";
import { loadName } from "../db/users";
import { touchPeak } from "../db/peak";

// Open matchmaking, mounted at /api/match. FIND RACE, then the phone polls until it has a room code,
// then joins that room like any other. Signed in only.

export const matchRoutes = new Hono<AppEnv>();

const matchmaker = (c: Context<AppEnv>) => c.env.MATCHER.get(c.env.MATCHER.idFromName("global"));

// POST /api/match { carId, stake } → { status: "searching", until } or { status: "matched", code }
// 403 no_name: pick a driver name first · 403 rank_locked: a Kami car your best rank hasn't opened · 400 cant_afford: not enough CR for this stake
matchRoutes.post("/", requireUser, async (c) => {
  const request = parseOpenMatch(await c.req.json().catch(() => null));
  if (!request) return c.json({ error: "bad_request" }, 400);
  const db = c.env.DB;
  const userId = c.get("userId");
  const [name, credits, rankRaces] = await Promise.all([loadName(db, userId), balanceOf(db, userId, "CR"), loadRankRaces(db, userId)]);
  if (!name) return c.json({ error: "no_name" }, 403);
  if (!canDriveId(request.carId, await touchPeak(db, userId, rankRaces))) return c.json({ error: "rank_locked" }, 403); // a Kami car not yet open
  if (refillIfBroke(credits) < request.stake) return c.json({ error: "cant_afford" }, 400); // the room refills the broke at the door
  const ticket = await matchmaker(c).find({
    userId, carId: request.carId, tier: request.tier, stake: request.stake, rank: rankStanding(rankRaces).rank, until: Date.now() + SEARCH_MS,
  });
  return c.json(ticket);
});

// GET /api/match → how your search stands: searching, matched (join this code), or none
matchRoutes.get("/", requireUser, async (c) => c.json(await matchmaker(c).poll(c.get("userId"))));

// DELETE /api/match → 204: CANCEL
matchRoutes.delete("/", requireUser, async (c) => {
  await matchmaker(c).cancel(c.get("userId"));
  return c.body(null, 204);
});
