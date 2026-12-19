import { Hono, type Context } from "hono";
import {
  checkSend,
  drawLoginCode,
  loginCodeStatus,
  nameKey,
  parseCodeRequest,
  parseDriverName,
  parseNameRequest,
  parseVerifyRequest,
} from "@redline/shared";
import type { AppEnv } from "../env";
import { loginCodeHash, randomUint32 } from "../auth/crypto";
import { sendLoginCode } from "../auth/email";
import { clearSessionCookie, endSession, requireUser, startSession } from "../auth/session";
import { claimBonus } from "../db/best";
import { addWrongTry, consumeCode, loadCode, saveCode } from "../db/loginCodes";
import { claimName, createUser, deleteUser, findByEmail, isNameFree, loadMe, loadName } from "../db/users";

// Sign-in, mounted at /api/auth: email → 6-digit code → (new accounts) driver name.
// Every body is parsed before use; one that isn't JSON at all becomes null, which the parser rejects.

export const authRoutes = new Hono<AppEnv>();

// The signed-in player as JSON, or 401 if the account is gone (deleted in another tab).
const meResponse = async (c: Context<AppEnv>, userId: string): Promise<Response> => {
  const me = await loadMe(c.env.DB, userId);
  return me ? c.json(me) : c.json({ error: "signedOut" }, 401);
};

// POST /api/auth/code { email } → 204, a code is on its way
authRoutes.post("/code", async (c) => {
  const req = parseCodeRequest(await c.req.json().catch(() => null));
  if (!req) return c.json({ error: "badEmail" }, 400);

  const now = Date.now();
  const stored = await loadCode(c.env.DB, req.email);
  const check = checkSend(stored?.history ?? null, now); // 30 s between codes, 5 an hour
  if (!check.ok) return c.json({ error: check.error, waitS: check.waitS }, 429);

  const code = drawLoginCode(randomUint32);
  await saveCode(c.env.DB, req.email, await loginCodeHash(req.email, code), check.next, now);
  const delivery = await sendLoginCode(c.env, c.req.url, req.email, code);
  return delivery === "failed" ? c.json({ error: "emailFailed" }, 502) : c.body(null, 204);
});

// POST /api/auth/verify { email, code } → 200 Me, and the session cookie is set.
// Me.name null means a new account: the browser shows the name screen next.
authRoutes.post("/verify", async (c) => {
  const req = parseVerifyRequest(await c.req.json().catch(() => null));
  if (!req) return c.json({ error: "badCode" }, 400);

  const stored = await loadCode(c.env.DB, req.email);
  if (!stored?.codeHash) return c.json({ error: "expired" }, 410); // never sent, or already used
  const status = loginCodeStatus(stored.state, Date.now());
  if (status === "locked") return c.json({ error: "locked" }, 429);
  if (status === "expired") return c.json({ error: "expired" }, 410);

  if (!(await consumeCode(c.env.DB, req.email, await loginCodeHash(req.email, req.code)))) {
    await addWrongTry(c.env.DB, req.email);
    return c.json({ error: "wrongCode" }, 401);
  }

  const userId = (await findByEmail(c.env.DB, req.email)) ?? (await createUser(c.env.DB, req.email));
  await startSession(c, userId);
  return meResponse(c, userId);
});

// GET /api/auth/me → Me, or 401 signedOut. How the game knows who's signed in, and their balance.
authRoutes.get("/me", requireUser, (c) => meResponse(c, c.get("userId")));

// POST /api/auth/signout → 204. This browser only; LIVE switches off on the phone.
authRoutes.post("/signout", async (c) => {
  await endSession(c);
  return c.body(null, 204);
});

// DELETE /api/auth/me { name } → 204. Typing your driver name is the confirmation (case ignored).
// Everything goes at once; there's no undo. 400 badName: the name didn't match.
authRoutes.delete("/me", requireUser, async (c) => {
  const userId = c.get("userId");
  const body: unknown = await c.req.json().catch(() => null);
  const typed = typeof body === "object" && body !== null ? (body as Record<string, unknown>).name : null;
  const name = await loadName(c.env.DB, userId);
  if (typeof typed !== "string" || !name || nameKey(typed.trim()) !== nameKey(name)) return c.json({ error: "badName" }, 400);
  await c.env.MATCHER.get(c.env.MATCHER.idFromName("global")).cancel(userId); // out of any open-match queue
  await deleteUser(c.env.DB, userId);
  clearSessionCookie(c);
  return c.body(null, 204);
});

// GET /api/auth/names/:name → { free }. Feeds "✓ Havoc is free" while typing.
authRoutes.get("/names/:name", async (c) => {
  const name = parseDriverName(c.req.param("name"));
  if (!name) return c.json({ error: "badName" }, 400);
  return c.json({ free: await isNameFree(c.env.DB, name) });
});

// POST /api/auth/name { name, bestRun } → 200 Me. New accounts only: a name is picked once.
authRoutes.post("/name", requireUser, async (c) => {
  const req = parseNameRequest(await c.req.json().catch(() => null));
  if (!req) return c.json({ error: "badName" }, 400);
  const result = await claimName(c.env.DB, c.get("userId"), req.name);
  if (result !== "ok") return c.json({ error: result }, 409);
  // A guest who just raced a best link: +250 CR on top of the 1,000 (once, within the hour). No bonus is no error.
  if (req.bestRun) await claimBonus(c.env.DB, req.bestRun, c.get("userId"), Date.now());
  return meResponse(c, c.get("userId"));
});