import { Hono } from "hono";
import type { AppEnv } from "./env";
import { authRoutes } from "./routes/auth";
import { garageRoutes } from "./routes/garage";
import { playerRoutes } from "./routes/players";
import { roomRoutes } from "./routes/rooms";

// Cloudflare finds the Durable Object class through the Worker's exports.
export { RaceRoom } from "./RaceRoom";
export { PlayerHub } from "./PlayerHub";

// The Worker's API. Each area's routes live in their own file under routes/ and are mounted here.
const app = new Hono<AppEnv>();

// GET /api/health → { ok: true, time: "..." }
app.get("/api/health", (c) => c.json({ ok: true, time: new Date().toISOString() }));

app.route("/api/auth", authRoutes); // sign-in, /me, driver names
app.route("/api/rooms", roomRoutes); // live rooms
app.route("/api/garage", garageRoutes); // the live garage: the car check's condition and repairs
app.route("/api/players", playerRoutes); // profiles, follows, challenges, your hub socket

// Any other /api path gets a JSON 404 instead of the game's HTML page.
app.notFound((c) => c.json({ error: "not found" }, 404));

export default app;