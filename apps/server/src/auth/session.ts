import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Context, MiddlewareHandler } from "hono";
import type { AppEnv } from "../env";
import { newSessionToken, sha256 } from "./crypto";

// Sessions: after a good login code, the browser gets a cookie holding a random token. Every request
// sends it back; we hash it and look the hash up. The database only ever sees hashes.

const COOKIE = "rl_session";
const DAY_MS = 24 * 60 * 60 * 1000;
const SESSION_MS = 30 * DAY_MS; // 30 days...
const RENEW_AFTER_MS = DAY_MS; // ...pushed back to 30 when you play, at most once a day (one write, not one per request)

// The cookie's safety flags:
// httpOnly: page scripts can't read it, so injected JavaScript can't steal it.
// sameSite Lax: other sites can link to us, but their pages can't make the browser send it on their requests.
// secure: sent over HTTPS only. On for every HTTPS request (all of production). Off only on plain-http local dev,
// because a browser drops a Secure cookie that arrives over http://192.168.x.x (testing on a phone over Wi-Fi).
const setSessionCookie = (c: Context<AppEnv>, token: string): void =>
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    sameSite: "Lax",
    secure: new URL(c.req.url).protocol === "https:",
    path: "/",
    maxAge: SESSION_MS / 1000, // seconds
  });

// Signs this browser in as userId: a new token, its hash saved, the token in the cookie.
export const startSession = async (c: Context<AppEnv>, userId: string): Promise<void> => {
  const token = newSessionToken();
  const now = Date.now();
  await c.env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?1, ?2, ?3, ?4)")
    .bind(await sha256(token), userId, now + SESSION_MS, now)
    .run();
  setSessionCookie(c, token);
};

// SIGN OUT: this browser's session row goes, and so does the cookie. Other devices stay signed in.
export const endSession = async (c: Context<AppEnv>): Promise<void> => {
  const token = getCookie(c, COOKIE);
  if (token) await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?1").bind(await sha256(token)).run();
  deleteCookie(c, COOKIE, { path: "/" });
};

// The cookie alone (after DELETE ACCOUNT the session rows are already gone with the user).
export const clearSessionCookie = (c: Context<AppEnv>): void => {
  deleteCookie(c, COOKIE, { path: "/" });
};

// The signed-in user's id, or null. Renews the session at most once a day while it's in use.
export const readSession = async (c: Context<AppEnv>): Promise<string | null> => {
  const token = getCookie(c, COOKIE);
  if (!token) return null;
  const hash = await sha256(token);
  const row = await c.env.DB.prepare("SELECT user_id, expires_at FROM sessions WHERE token_hash = ?1")
    .bind(hash)
    .first<{ user_id: string; expires_at: number }>();
  if (!row) return null;
  const now = Date.now();
  if (row.expires_at <= now) {
    await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?1").bind(hash).run(); // tidy up
    return null;
  }
  if (row.expires_at - now < SESSION_MS - RENEW_AFTER_MS) {
    await c.env.DB.prepare("UPDATE sessions SET expires_at = ?1 WHERE token_hash = ?2").bind(now + SESSION_MS, hash).run();
    setSessionCookie(c, token); // the browser's copy gets the new 30 days too
  }
  return row.user_id;
};

// Middleware for routes that need a signed-in user: 401 signedOut, or c.get("userId") is set for the handler.
export const requireUser: MiddlewareHandler<AppEnv> = async (c, next) => {
  const userId = await readSession(c);
  if (!userId) return c.json({ error: "signedOut" }, 401);
  c.set("userId", userId);
  await next();
};