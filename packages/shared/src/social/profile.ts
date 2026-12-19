import { parseRank, type Rank, type RankStanding } from "../ranks/ranks";
import type { Presence } from "./player";

// A driver's profile: their time-slip card (name, rank, followers, BEST ¼ / WIN / RACES / STREAK),
// online status, you vs them, and, on your own profile, your top rivals.
// GET /api/players/:id → Profile (and /api/players/me for yours)

export type ProfileStats = {
  readonly bestQuarterS: number | null; // fastest ¼ mile live time; null: none yet
  readonly winPct: number | null; // whole percent of counted live races won; null: no races yet
  readonly races: number; // live races that counted (somebody won)
  readonly streak: string | null; // "W3" · "L1"; null: no races yet
};

export type RivalRow = {
  readonly id: string;
  readonly name: string;
  readonly rank: Rank;
  readonly crew?: string | null; // a crew driver's tag: their emblem shows beside the name
};

export type HeadToHead = {
  readonly wins: number; // yours
  readonly losses: number;
};

export type Profile = {
  readonly id: string;
  readonly name: string;
  readonly crew?: string | null; // a crew driver's tag: their emblem shows beside the name
  readonly isYou: boolean;
  readonly rank: RankStanding;
  readonly followers: number;
  readonly following: boolean; // you follow them (one-way, no notifications)
  readonly stats: ProfileStats;
  readonly presence: Presence;
  readonly headToHead: HeadToHead | null; // null on your own profile
  readonly rivals: readonly RivalRow[]; // your own profile only: the drivers you've raced most, most first
};

export const TOP_RIVALS = 10; // a phone shows 2–3 at once; the rest scroll

// ── Pure helpers (the server works out the numbers, the browser formats them) ──

// Results newest first → "W3" (three wins in a row) or "L1". Null with no races.
export const streakOf = (wonNewestFirst: readonly boolean[]): string | null => {
  const first = wonNewestFirst[0];
  if (first === undefined) return null;
  const run = wonNewestFirst.findIndex((won) => won !== first);
  return `${first ? "W" : "L"}${run === -1 ? wonNewestFirst.length : run}`;
};

export const winPct = (wins: number, races: number): number | null => (races === 0 ? null : Math.round((wins / races) * 100));

// The follower count is just a number: 312 · 1.2K · 12K · 1.2M
export const followersLabel = (n: number): string => {
  const short = (value: number, unit: string): string => `${value >= 10 ? Math.round(value) : Math.round(value * 10) / 10}${unit}`;
  if (n >= 1_000_000) return short(n / 1_000_000, "M");
  if (n >= 1_000) return short(n / 1_000, "K");
  return String(n);
};

// "Seen 2h ago", for an offline profile.
export const seenAgo = (lastSeen: number | null, now: number): string => {
  if (lastSeen === null) return "Offline";
  const minutes = Math.max(0, Math.floor((now - lastSeen) / 60_000));
  if (minutes < 1) return "Seen just now";
  if (minutes < 60) return `Seen ${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Seen ${hours}h ago`;
  return `Seen ${Math.floor(hours / 24)}d ago`;
};

// ── Checking what crosses the boundary ──

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const numOrNull = (v: unknown): number | null | undefined => (v === null ? null : isNum(v) ? v : undefined);

const parseStanding = (v: unknown): RankStanding | null => {
  if (!isRecord(v)) return null;
  const rank = parseRank(v.rank);
  return rank && isNum(v.score) && isNum(v.bar) && isCount(v.races) ? { rank, score: v.score, bar: v.bar, races: v.races } : null;
};

const parseStats = (v: unknown): ProfileStats | null => {
  if (!isRecord(v) || !isCount(v.races)) return null;
  const bestQuarterS = numOrNull(v.bestQuarterS);
  const pct = numOrNull(v.winPct);
  const streak = v.streak === null || typeof v.streak === "string" ? v.streak : undefined;
  if (bestQuarterS === undefined || pct === undefined || streak === undefined) return null;
  return { bestQuarterS, winPct: pct, races: v.races, streak };
};

const parsePresence = (v: unknown): Presence | null => {
  if (!isRecord(v) || typeof v.online !== "boolean") return null;
  const lastSeen = numOrNull(v.lastSeen);
  return lastSeen === undefined ? null : { online: v.online, lastSeen };
};

const parseRival = (v: unknown): RivalRow | null => {
  if (!isRecord(v) || typeof v.id !== "string" || typeof v.name !== "string") return null;
  const rank = parseRank(v.rank);
  return rank ? { id: v.id, name: v.name, rank, crew: typeof v.crew === "string" ? v.crew : null } : null;
};

// Server → browser, rebuilt field by field.
export const parseProfile = (body: unknown): Profile | null => {
  if (!isRecord(body) || typeof body.id !== "string" || typeof body.name !== "string") return null;
  if (typeof body.isYou !== "boolean" || typeof body.following !== "boolean" || !isCount(body.followers)) return null;
  const rank = parseStanding(body.rank);
  const stats = parseStats(body.stats);
  const presence = parsePresence(body.presence);
  const h2h = body.headToHead;
  const headToHead = h2h === null ? null : isRecord(h2h) && isCount(h2h.wins) && isCount(h2h.losses) ? { wins: h2h.wins, losses: h2h.losses } : undefined;
  const rivals = Array.isArray(body.rivals) ? body.rivals.map(parseRival) : null;
  if (!rank || !stats || !presence || headToHead === undefined || !rivals || rivals.some((r) => r === null)) return null;
  const crew = typeof body.crew === "string" ? body.crew : null;
  return {
    id: body.id, name: body.name, crew, isYou: body.isYou, rank, followers: body.followers, following: body.following,
    stats, presence, headToHead, rivals: rivals.filter((r): r is RivalRow => r !== null),
  };
};
