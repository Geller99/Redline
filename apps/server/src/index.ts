import { Hono } from "hono";
import type { AppEnv } from "./env";
import { authRoutes } from "./routes/auth";
import { bestRoutes } from "./routes/best";
import { feedRoutes } from "./routes/feed";
import { runCrewShift } from "./crew/shift";
import { garageRoutes } from "./routes/garage";
import { matchRoutes } from "./routes/match";
import { ogRoutes } from "./routes/og";
import { playerRoutes } from "./routes/players";
import { rankingRoutes } from "./routes/rankings";
import { replayRoutes } from "./routes/replays";
import { roomRoutes } from "./routes/rooms";

// Cloudflare finds the Durable Object class through the Worker's exports.
export { RaceRoom } from "./RaceRoom";
export { PlayerHub } from "./PlayerHub";
export { Matchmaker } from "./Matchmaker";

// The Worker's API. Each area's routes live in their own file under routes/ and are mounted here.
const app = new Hono<AppEnv>();

// GET /api/health → { ok: true, time: "..." }
app.get("/api/health", (c) => c.json({ ok: true, time: new Date().toISOString() }));

app.route("/api/auth", authRoutes); // sign-in, /me, driver names
app.route("/api/rooms", roomRoutes); // live rooms
app.route("/api/match", matchRoutes); // open matchmaking: FIND RACE, the 15 s search, CANCEL
app.route("/api/garage", garageRoutes); // the live garage: the car check's condition and repairs
app.route("/api/players", playerRoutes); // profiles, follows, challenges, your hub socket
app.route("/api/feed", feedRoutes); // the FEED tab: ON THE STRIP and the online count
app.route("/api/rankings", rankingRoutes); // QUICKEST TODAY
app.route("/api/best", bestRoutes); // Beat My Run: the run to beat, and every try at it
app.route("/api/replays", replayRoutes); // feed replays: saved races with every tap
app.route("/", ogRoutes); // link previews: /j/CODE, /bmr/name, /p/name with their own tags, and their cards at /api/og/…

// Any other /api path gets a JSON 404 instead of the game's HTML page.
app.notFound((c) => c.json({ error: "not found" }, 404));

// The Worker: the API above, plus the cron (wrangler.jsonc "triggers"): every 5 minutes the crews race each other.
export default {
  fetch: app.fetch,
  scheduled: (_controller: ScheduledController, env: Env, ctx: ExecutionContext) => {
    ctx.waitUntil(runCrewShift(env.DB, Date.now()));
  },
} satisfies ExportedHandler<Env>;