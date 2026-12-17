import { Hono } from "hono";
import { parseCreateRoom } from "@redline/shared";
import { loadCredits } from "./db";

// Cloudflare finds the Durable Object class through the Worker's exports.
export { RaceRoom } from "./RaceRoom";

// The Worker's API. `Env` (DB, ROOMS) is generated from wrangler.jsonc by `npm run types`.
const app = new Hono<{ Bindings: Env }>();

// GET /api/health → { ok: true, time: "..." }
app.get("/api/health", (c) => c.json({ ok: true, time: new Date().toISOString() }));

// Five random digits, 10000–99999.
const newCode = (): string => String(10000 + ((crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) % 90000));

// POST /api/rooms { finishM, difficulty, stake, carId } → 201 { code }
app.post("/api/rooms", async (c) => {
  const settings = parseCreateRoom(await c.req.json().catch(() => null));
  if (!settings) return c.json({ error: "bad_request" }, 400);
  // A code might be taken: try a few.
  for (let tries = 0; tries < 5; tries++) {
    const code = newCode();
    const room = c.env.ROOMS.get(c.env.ROOMS.idFromName(code)); // the same code always reaches the same room
    if (await room.init(code, settings)) return c.json({ code }, 201);
  }
  return c.json({ error: "busy" }, 503);
});

const isCode = (code: string): boolean => /^\d{5}$/.test(code);

// GET /api/rooms/:code → { settings, players, phase }: lets the joiner pick a car of the right tier first
app.get("/api/rooms/:code", async (c) => {
  const code = c.req.param("code");
  const info = isCode(code) ? await c.env.ROOMS.get(c.env.ROOMS.idFromName(code)).info() : null;
  return info ? c.json(info) : c.json({ error: "not_found" }, 404);
});

// GET /api/players/:id → { credits }: your live wallet, before you're in a room
app.get("/api/players/:id", async (c) => {
  const id = c.req.param("id");
  if (!/^[0-9a-f]{1,64}$/.test(id)) return c.json({ error: "bad_request" }, 400);
  return c.json({ credits: await loadCredits(c.env.DB, id) });
});

// GET /api/rooms/:code/ws → hand the WebSocket to that room's Durable Object.
// async: every path returns a Promise, so TS sees one return type (fetch() is already a Promise).
app.get("/api/rooms/:code/ws", async (c) => {
  if (c.req.header("Upgrade") !== "websocket") return c.json({ error: "expected_websocket" }, 426);
  const code = c.req.param("code");
  if (!isCode(code)) return c.json({ error: "not_found" }, 404);
  return c.env.ROOMS.get(c.env.ROOMS.idFromName(code)).fetch(c.req.raw);
});

// Any other /api path gets a JSON 404 instead of the game's HTML page.
app.notFound((c) => c.json({ error: "not found" }, 404));

export default app;