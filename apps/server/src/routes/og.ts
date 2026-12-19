import { Hono, type Context } from "hono";
import { SITE_META, cardArtPath, paintOf, parsePaint, bestMeta, carHp, roster, runAccuracy, inviteMeta, nameKey, profileMeta, type LinkMeta } from "@redline/shared";
import type { AppEnv } from "../env";
import { loadBest } from "../db/best";
import { loadStats } from "../db/social";
import { bestCard, inviteCard, profileCard, renderCard } from "../og/card";
import { pageWithMeta } from "../og/meta";

// Link previews, mounted at the root. The pages (/j/CODE, /bmr/name, /p/name) are the game itself with that
// link's own preview tags; their pictures are drawn at /api/og/…png on the night-race art and cached at the edge.
// Nothing here needs a sign-in: crawlers have no cookies. Cards keep numbers few: the time, and on BMR the car's HP and the run's accuracy.

export const ogRoutes = new Hono<AppEnv>();

const isCode = (code: string): boolean => /^\d{5}$/.test(code);
const roomOf = (c: Context<AppEnv>, code: string) => c.env.ROOMS.get(c.env.ROOMS.idFromName(code));
// The card's art in a paint pair, from this site's own copy: ?p= when the link has one, else the seed's own.
// The card's art in a paint pair: ?p= when the link has one, else the seed's own. Read straight from the static
// files (the ASSETS binding) and handed to satori as a data URL: a Worker fetching its own site's address gets
// nothing back, which drew a black card with no cars.
const artCache = new Map<string, Promise<string>>(); // per isolate: each JPEG is read and encoded once
const toBase64 = (bytes: Uint8Array): string => {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); // in chunks: no stack overflow
  return btoa(text);
};
const artOf = (c: Context<AppEnv>, seed: string): Promise<string> => {
  const path = cardArtPath(parsePaint(c.req.query("p")) ?? paintOf(seed));
  let art = artCache.get(path);
  if (!art) {
    art = c.env.ASSETS.fetch(new Request(new URL(path, c.req.url))).then(async (res) => {
      if (!res.ok) throw new Error(`No card art at ${path}`);
      return `data:image/jpeg;base64,${toBase64(new Uint8Array(await res.arrayBuffer()))}`;
    });
    art.catch(() => artCache.delete(path)); // a failed read is tried again next time
    artCache.set(path, art);
  }
  return art;
};

// A private room still waiting for its guest (an invite worth previewing). Null: gone, full, or open matchmaking.
const openInvite = async (c: Context<AppEnv>, code: string) => {
  const info = isCode(code) ? await roomOf(c, code).info() : null;
  return info && !info.settings.open && info.phase === "waiting" && info.hostName ? info.hostName : null;
};

// A driver by name (any case): their name as they wrote it and their best live ¼. Null: no such driver.
const publicDriver = async (c: Context<AppEnv>, name: string) => {
  const db = c.env.DB;
  const user = await db.prepare("SELECT id, name FROM users WHERE name_key = ?1").bind(nameKey(name)).first<{ id: string; name: string | null }>();
  if (!user?.name) return null;
  const stats = await loadStats(db, user.id);
  return { name: user.name, bestS: stats.bestQuarterS };
};

// A card image, from the edge cache when it's been drawn before (same address = same picture).
const cachedCard = async (c: Context<AppEnv>, draw: () => Promise<string | null>): Promise<Response> => {
  const cache = caches.default;
  const hit = await cache.match(c.req.raw);
  if (hit) return hit;
  const html = await draw();
  if (!html) return c.json({ error: "not_found" }, 404);
  const image = await renderCard(html);
  c.executionCtx.waitUntil(cache.put(c.req.raw, image.clone()));
  return image;
};

const page = (c: Context<AppEnv>, meta: LinkMeta | null) => pageWithMeta(c, meta ?? SITE_META);
const stripPng = (file: string): string => file.replace(/\.png$/, "");

// ── Pages ──

// /j/48217 → "HAVOC wants a race."
ogRoutes.get("/j/:code", async (c) => {
  const code = c.req.param("code");
  const host = await openInvite(c, code);
  return page(c, host ? inviteMeta(host, code) : null);
});

// /bmr/vettel → "Vettel ran a 7.198. Your move."
ogRoutes.get("/bmr/:name", async (c) => {
  const loaded = await loadBest(c.env.DB, c.req.param("name"));
  return page(c, loaded && bestMeta(loaded.best.ownerName, loaded.best.timeS, parsePaint(c.req.query("p"))));
});

// /p/vettel → "Vettel on REDLINE"
ogRoutes.get("/p/:name", async (c) => {
  const driver = await publicDriver(c, c.req.param("name"));
  return page(c, driver && profileMeta(driver.name, driver.bestS));
});

// ── Pictures ──

ogRoutes.get("/api/og/j/:file", (c) =>
  cachedCard(c, async () => {
    const code = stripPng(c.req.param("file"));
    const host = await openInvite(c, code);
    return host ? inviteCard(await artOf(c, code), host) : null;
  }),
);

ogRoutes.get("/api/og/bmr/:file", (c) =>
  cachedCard(c, async () => {
    const name = stripPng(c.req.param("file"));
    const loaded = await loadBest(c.env.DB, name);
    if (!loaded) return null;
    const { best } = loaded;
    const car = roster.find((r) => r.id === best.carId);
    const spec = { car: car?.displayName ?? "", engine: car?.engineName ?? "", hp: carHp(best.carId), accuracy: runAccuracy(best) };
    return bestCard(await artOf(c, name.toLowerCase()), best.ownerName, best.timeS, spec);
  }),
);

ogRoutes.get("/api/og/p/:file", (c) =>
  cachedCard(c, async () => {
    const name = stripPng(c.req.param("file"));
    const driver = await publicDriver(c, name);
    return driver ? profileCard(await artOf(c, name.toLowerCase()), driver.name, driver.bestS) : null;
  }),
);

// ── For the game: /p/name opens that driver's profile once you're signed in ──

// GET /api/og/driver/:name → { id } (public: the id is in every profile address the game already uses)
ogRoutes.get("/api/og/driver/:name", async (c) => {
  const row = await c.env.DB.prepare("SELECT id FROM users WHERE name_key = ?1 AND name IS NOT NULL")
    .bind(nameKey(c.req.param("name")))
    .first<{ id: string }>();
  return row ? c.json({ id: row.id }) : c.json({ error: "not_found" }, 404);
});
