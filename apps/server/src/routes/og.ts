import { Hono, type Context } from "hono";
import { SITE_META, bestMeta, inviteMeta, nameKey, profileMeta, rankStanding, type LinkMeta, type Rank } from "@redline/shared";
import type { AppEnv } from "../env";
import { loadBest } from "../db/best";
import { loadRankRaces } from "../db/races";
import { followerCount, loadStats } from "../db/social";
import { bestCard, inviteCard, profileCard, renderCard } from "../og/card";
import { pageWithMeta } from "../og/meta";

// Link previews, mounted at the root. The pages (/j/CODE, /bmr/name, /p/name) are the game itself with that
// link's own preview tags; their pictures are drawn at /api/og/…png and cached at the edge.
// Nothing here needs a sign-in: crawlers have no cookies. Each card shows only public things
// (name, rank, follower count, live times), never an email or a balance.

export const ogRoutes = new Hono<AppEnv>();

const isCode = (code: string): boolean => /^\d{5}$/.test(code);
const DISTANCES: Readonly<Record<string, string>> = { "201.168": "⅛ mile", "402.336": "¼ mile", "804.672": "½ mile" };
const distanceOf = (finishM: number): string => DISTANCES[String(finishM)] ?? `${Math.round(finishM)} m`;
const roomOf = (c: Context<AppEnv>, code: string) => c.env.ROOMS.get(c.env.ROOMS.idFromName(code));

// A private room still waiting for its guest (an invite worth previewing). Null: gone, full, or open matchmaking.
const openInvite = async (c: Context<AppEnv>, code: string) => {
  const info = isCode(code) ? await roomOf(c, code).info() : null;
  return info && !info.settings.open && info.phase === "waiting" && info.hostName ? { ...info, hostName: info.hostName } : null;
};

// A driver's public card: name, rank, followers, live stats. Found by name, any case. Null: no such driver.
const publicDriver = async (c: Context<AppEnv>, name: string) => {
  const db = c.env.DB;
  const user = await db.prepare("SELECT id, name FROM users WHERE name_key = ?1").bind(nameKey(name)).first<{ id: string; name: string | null }>();
  if (!user?.name) return null;
  const [rankRaces, followers, stats] = await Promise.all([loadRankRaces(db, user.id), followerCount(db, user.id), loadStats(db, user.id)]);
  return { name: user.name, rank: rankStanding(rankRaces).rank, followers, stats };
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

// /j/48217 → "HAVOC wants a race"
ogRoutes.get("/j/:code", async (c) => {
  const code = c.req.param("code");
  const room = await openInvite(c, code);
  return page(c, room && inviteMeta(room.hostName, code, { distance: distanceOf(room.settings.finishM), stake: room.settings.stake }));
});

// /bmr/havoc → "Havoc's best ¼ · 6.412"
ogRoutes.get("/bmr/:name", async (c) => {
  const loaded = await loadBest(c.env.DB, c.req.param("name"));
  return page(c, loaded && bestMeta(loaded.best.ownerName, loaded.best.timeS, loaded.best.carId));
});

// /p/havoc → Havoc's driver card
ogRoutes.get("/p/:name", async (c) => {
  const driver = await publicDriver(c, c.req.param("name"));
  return page(c, driver && profileMeta(driver.name, driver.rank, driver.stats.bestQuarterS));
});

// ── Pictures ──

ogRoutes.get("/api/og/j/:file", (c) =>
  cachedCard(c, async () => {
    const code = stripPng(c.req.param("file"));
    const room = await openInvite(c, code);
    if (!room) return null;
    const host = await publicDriver(c, room.hostName);
    return inviteCard(room.hostName, host?.rank ?? null, code, [distanceOf(room.settings.finishM).toUpperCase(), `${room.settings.stake} CR`]);
  }),
);

ogRoutes.get("/api/og/bmr/:file", (c) =>
  cachedCard(c, async () => {
    const loaded = await loadBest(c.env.DB, stripPng(c.req.param("file")));
    return loaded && bestCard(loaded.best.ownerName, loaded.best.rank, loaded.best.timeS, loaded.best.carId);
  }),
);

ogRoutes.get("/api/og/p/:file", (c) =>
  cachedCard(c, async () => {
    const driver = await publicDriver(c, stripPng(c.req.param("file")));
    if (!driver) return null;
    const { stats } = driver;
    const streakColor = stats.streak?.startsWith("W") ? "#6ee6b3" : stats.streak?.startsWith("L") ? "#ff7186" : undefined;
    const rows: (readonly [string, string, string?])[] = [
      ["BEST ¼", stats.bestQuarterS === null ? "—" : stats.bestQuarterS.toFixed(3)],
      ["WIN", stats.winPct === null ? "—" : `${stats.winPct}%`],
      ["RACES", String(stats.races)],
      ["STREAK", stats.streak ?? "—", streakColor],
    ];
    return profileCard(driver.name, driver.rank as Rank, driver.followers, rows);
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
