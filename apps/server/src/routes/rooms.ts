import { Hono } from "hono";
import { canDriveId, parseCreateRoom } from "@redline/shared";
import { touchPeak } from "../db/peak";
import { USER_HEADER, type AppEnv } from "../env";
import { requireUser } from "../auth/session";

// Live rooms, mounted at /api/rooms. Making a room and connecting to one need a signed-in user;
// looking a room up (its tier and stake, before picking a car) doesn't.

export const roomRoutes = new Hono<AppEnv>();

// Five random digits, 10000–99999.
export const newCode = (): string => String(10000 + ((crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) % 90000));

const isCode = (code: string): boolean => /^\d{5}$/.test(code);

// POST /api/rooms { finishM, difficulty, stake, carId } → 201 { code } · 403 rank_locked: a Kami car not yet open
roomRoutes.post("/", requireUser, async (c) => {
  const body: unknown = await c.req.json().catch(() => null);
  const settings = parseCreateRoom(body);
  if (!settings) return c.json({ error: "bad_request" }, 400);
  // A Kami room needs a Kami car you've opened (parseCreateRoom already checked the car exists).
  const carId = String((body as { carId?: unknown }).carId);
  if (!canDriveId(carId, await touchPeak(c.env.DB, c.get("userId")))) return c.json({ error: "rank_locked" }, 403);
  // A code might be taken: try a few.
  for (let tries = 0; tries < 5; tries++) {
    const code = newCode();
    const room = c.env.ROOMS.get(c.env.ROOMS.idFromName(code)); // the same code always reaches the same room
    if (await room.init(code, settings)) return c.json({ code }, 201);
  }
  return c.json({ error: "busy" }, 503);
});

// GET /api/rooms/:code → { settings, players, phase }: lets the joiner pick a car of the right tier first
roomRoutes.get("/:code", async (c) => {
  const code = c.req.param("code");
  const info = isCode(code) ? await c.env.ROOMS.get(c.env.ROOMS.idFromName(code)).info() : null;
  return info ? c.json(info) : c.json({ error: "not_found" }, 404);
});

// GET /api/rooms/:code/ws → hand the WebSocket to that room, stamped with who you are.
// A copy of the request with the user header set: set() replaces any value a client tried to send.
roomRoutes.get("/:code/ws", requireUser, async (c) => {
  if (c.req.header("Upgrade") !== "websocket") return c.json({ error: "expected_websocket" }, 426);
  const code = c.req.param("code");
  if (!isCode(code)) return c.json({ error: "not_found" }, 404);
  const headers = new Headers(c.req.raw.headers);
  headers.set(USER_HEADER, c.get("userId"));
  return c.env.ROOMS.get(c.env.ROOMS.idFromName(code)).fetch(new Request(c.req.raw, { headers }));
});