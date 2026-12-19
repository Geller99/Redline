import { Hono, type Context } from "hono";
import { newChallenge, parseChallengeRequest, rankStanding, type Profile } from "@redline/shared";
import { USER_HEADER, type AppEnv } from "../env";
import { requireUser } from "../auth/session";
import { loadRankRaces } from "../db/races";
import { follow, followerCount, isFollowing, loadHeadToHead, loadRivals, loadStats, unfollow } from "../db/social";
import { loadCrewTag, loadName } from "../db/users";

// Players, mounted at /api/players: profiles, follows, challenges, and your own hub socket.
// Everything needs a signed-in viewer: a profile shows how YOU stand against them.

export const playerRoutes = new Hono<AppEnv>();

const hubOf = (c: Context<AppEnv>, userId: string) => c.env.PLAYERS.get(c.env.PLAYERS.idFromName(userId));
const isUserId = (id: string): boolean => /^[A-Za-z0-9_-]{1,64}$/.test(id);

// A whole profile as `viewerId` sees it. Null: no such driver (or no name yet).
const loadProfile = async (c: Context<AppEnv>, viewerId: string, userId: string): Promise<Profile | null> => {
  const db = c.env.DB;
  const isYou = viewerId === userId;
  const [name, crew, rankRaces, followers, following, stats, presence, headToHead, rivals] = await Promise.all([
    loadName(db, userId),
    loadCrewTag(db, userId),
    loadRankRaces(db, userId),
    followerCount(db, userId),
    isYou ? Promise.resolve(false) : isFollowing(db, viewerId, userId),
    loadStats(db, userId),
    hubOf(c, userId).presence(),
    isYou ? Promise.resolve(null) : loadHeadToHead(db, viewerId, userId),
    isYou ? loadRivals(db, userId) : Promise.resolve([]),
  ]);
  if (!name) return null;
  return { id: userId, name, crew, isYou, rank: rankStanding(rankRaces), followers, following, stats, presence, headToHead, rivals };
};

// GET /api/players/me/ws → your hub's socket: online while it's open, FOR YOU arrives on it.
// (Listed before /:id so "me" isn't read as an id.)
playerRoutes.get("/me/ws", requireUser, async (c) => {
  if (c.req.header("Upgrade") !== "websocket") return c.json({ error: "expected_websocket" }, 426);
  const headers = new Headers(c.req.raw.headers);
  headers.set(USER_HEADER, c.get("userId")); // set() replaces any value a client tried to send
  return hubOf(c, c.get("userId")).fetch(new Request(c.req.raw, { headers }));
});

// GET /api/players/me → your own profile (with TOP RIVALS)
playerRoutes.get("/me", requireUser, async (c) => {
  const profile = await loadProfile(c, c.get("userId"), c.get("userId"));
  return profile ? c.json(profile) : c.json({ error: "signedOut" }, 401);
});

// GET /api/players/:id → their profile as you see it
playerRoutes.get("/:id", requireUser, async (c) => {
  const id = c.req.param("id");
  const profile = isUserId(id) ? await loadProfile(c, c.get("userId"), id) : null;
  return profile ? c.json(profile) : c.json({ error: "not_found" }, 404);
});

// POST /api/players/:id/follow → 204 · DELETE → 204. Following yourself is refused.
playerRoutes.post("/:id/follow", requireUser, async (c) => {
  const id = c.req.param("id");
  if (!isUserId(id) || id === c.get("userId") || !(await loadName(c.env.DB, id))) return c.json({ error: "not_found" }, 404);
  await follow(c.env.DB, c.get("userId"), id);
  return c.body(null, 204);
});

playerRoutes.delete("/:id/follow", requireUser, async (c) => {
  const id = c.req.param("id");
  if (!isUserId(id)) return c.json({ error: "not_found" }, 404);
  await unfollow(c.env.DB, c.get("userId"), id);
  return c.body(null, 204);
});

// POST /api/players/:id/challenge { code } → 201 { expiresAt }. The code is a room you just made and are
// waiting in alone; its settings travel with the challenge. 409 offline: they can't be challenged right now.
playerRoutes.post("/:id/challenge", requireUser, async (c) => {
  const toId = c.req.param("id");
  const me = c.get("userId");
  const req = parseChallengeRequest(await c.req.json().catch(() => null));
  if (!req) return c.json({ error: "bad_request" }, 400);
  if (!isUserId(toId) || toId === me || !(await loadName(c.env.DB, toId))) return c.json({ error: "not_found" }, 404);

  const room = c.env.ROOMS.get(c.env.ROOMS.idFromName(req.code));
  const settings = await room.openFor(me); // only your own room, still waiting for a driver
  if (!settings) return c.json({ error: "not_your_room" }, 409);

  const challenge = newChallenge(me, (await loadName(c.env.DB, me)) ?? "", req.code, settings, Date.now());
  if (!(await hubOf(c, toId).challenge(toId, challenge))) return c.json({ error: "offline" }, 409);
  return c.json({ expiresAt: challenge.expiresAt }, 201);
});

// DELETE /api/players/:id/challenge → 204: CANCEL. It leaves their FOR YOU.
playerRoutes.delete("/:id/challenge", requireUser, async (c) => {
  const toId = c.req.param("id");
  if (!isUserId(toId)) return c.json({ error: "not_found" }, 404);
  await hubOf(c, toId).removeChallenge(c.get("userId"));
  return c.body(null, 204);
});
