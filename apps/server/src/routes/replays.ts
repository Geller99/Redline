import { Hono } from "hono";
import type { AppEnv } from "../env";
import { requireUser } from "../auth/session";
import { loadBestReplay, loadRaceReplay } from "../db/replays";

// Feed replays, mounted at /api/replays: everything the phone needs to re-simulate a saved race.
// Signed in only, like the FEED tab they open from.

export const replayRoutes = new Hono<AppEnv>();

const isId = (id: string): boolean => /^[A-Za-z0-9_-]{1,80}$/.test(id);

// GET /api/replays/races/:id → RaceReplay: a race from ON THE STRIP
replayRoutes.get("/races/:id", requireUser, async (c) => {
  const id = c.req.param("id");
  const replay = isId(id) ? await loadRaceReplay(c.env.DB, id, c.get("userId")) : null;
  return replay ? c.json(replay) : c.json({ error: "not_found" }, 404);
});

// GET /api/replays/best/:id → RaceReplay: a try at a best link (FOR YOU's ▶ REPLAY). The owner's and the racer's only.
replayRoutes.get("/best/:id", requireUser, async (c) => {
  const id = c.req.param("id");
  const replay = isId(id) ? await loadBestReplay(c.env.DB, id, c.get("userId")) : null;
  return replay ? c.json(replay) : c.json({ error: "not_found" }, 404);
});
