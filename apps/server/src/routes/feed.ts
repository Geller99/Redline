import { Hono } from "hono";
import type { AppEnv } from "../env";
import { requireUser } from "../auth/session";
import { loadFeed } from "../db/feed";

// The FEED tab, mounted at /api/feed. FOR YOU isn't here: it arrives live on your hub socket.

export const feedRoutes = new Hono<AppEnv>();

// GET /api/feed → Feed { online, racesNow, strip }
feedRoutes.get("/", requireUser, async (c) => c.json(await loadFeed(c.env.DB, Date.now())));
