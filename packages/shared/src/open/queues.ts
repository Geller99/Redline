import { roster } from "../cars/roster";
import type { Tier } from "../cars/types";
import type { RoomSettings } from "../live/protocol";
import type { Rank } from "../ranks/ranks";
import type { Difficulty } from "../sim/difficulty";

// Open matchmaking: 8 queues (4 car tiers × 2 stakes). You wait up to 14 s for a human in your queue;
// after that a crew driver steps in. The rules are pure functions over a plain object, so the
// Matchmaker Durable Object only stores it, wakes up, and makes rooms.

export const OPEN_STAKES = [50, 100] as const;
export type OpenStake = (typeof OPEN_STAKES)[number];
export const OPEN_FINISH_M = 402.336; // ¼ mile only, for now
export const OPEN_DIFFICULTY: Difficulty = "sport"; // the shift and launch windows every open race uses
export const SEARCH_MS = 14_000; // how long you wait for a human before a crew driver steps in
export const OPEN_JOIN_MS = 20_000; // a matched room nobody joins closes after this
export const MATCHED_KEEP_MS = 60_000; // how long a "matched" answer waits for your phone to ask again
export const RETRY_MS = 5_000; // no crew driver free (or no room code): try again this much later
export const POLL_MS = 1_000; // the phone asks how the search is going this often

// The locked settings of an open room: ¼ mile, Sport, your tier, your stake.
export const openSettings = (tier: Tier, stake: OpenStake): RoomSettings => ({
  finishM: OPEN_FINISH_M, difficulty: OPEN_DIFFICULTY, tier, stake, open: true,
});

const isOpenStake = (v: unknown): v is OpenStake => v === 50 || v === 100;

// ── The API: POST /api/match { carId, stake }, GET /api/match, DELETE /api/match ──

export type OpenMatchRequest = { readonly carId: string; readonly stake: OpenStake };

// Checks a FIND RACE request. The tier comes from the car, never from the phone.
export const parseOpenMatch = (data: unknown): { readonly carId: string; readonly tier: Tier; readonly stake: OpenStake } | null => {
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  const car = roster.find((c) => c.id === d.carId);
  return car && isOpenStake(d.stake) ? { carId: car.id, tier: car.tier, stake: d.stake } : null;
};

// What the phone hears back. searching: still looking until `until` (server ms) · matched: join this room · none.
export type MatchTicket =
  | { readonly status: "searching"; readonly tier: Tier; readonly stake: OpenStake; readonly until: number }
  | { readonly status: "matched"; readonly code: string }
  | { readonly status: "none" };

const TIERS: readonly string[] = ["street", "sport", "elite", "kami"];

export const parseMatchTicket = (v: unknown): MatchTicket | null => {
  if (typeof v !== "object" || v === null) return null;
  const t = v as Record<string, unknown>;
  if (t.status === "none") return { status: "none" };
  if (t.status === "matched") return typeof t.code === "string" && /^\d{5}$/.test(t.code) ? { status: "matched", code: t.code } : null;
  if (t.status !== "searching" || typeof t.tier !== "string" || !TIERS.includes(t.tier)) return null;
  if (!isOpenStake(t.stake) || typeof t.until !== "number" || !Number.isFinite(t.until)) return null;
  return { status: "searching", tier: t.tier as Tier, stake: t.stake, until: t.until };
};

// ── The queues ──

// One driver waiting for a race.
export type Seeker = {
  readonly userId: string;
  readonly carId: string;
  readonly tier: Tier;
  readonly stake: OpenStake;
  readonly rank: Rank; // picks a crew driver near your level
  readonly until: number; // when a crew driver steps in
};

// A search that ended in a room: kept a minute so the phone's next poll hears the code.
export type Found = { readonly userId: string; readonly code: string; readonly at: number };

export type Queues = { readonly seekers: readonly Seeker[]; readonly found: readonly Found[] };

export const EMPTY_QUEUES: Queues = { seekers: [], found: [] };

const sameQueue = (a: Seeker, b: Seeker): boolean => a.tier === b.tier && a.stake === b.stake;

// Forget this driver: out of every queue, and any old room code.
export const cancel = (q: Queues, userId: string): Queues => ({
  seekers: q.seekers.filter((s) => s.userId !== userId),
  found: q.found.filter((f) => f.userId !== userId),
});

// FIND RACE. Someone already waiting in the same queue (the longest-waiting first): they're your rival,
// and both leave the queue (the caller makes the room, then calls `found`). Nobody: you join the queue.
// Searching again replaces your old search.
export const join = (q: Queues, seeker: Seeker, now: number): { readonly queues: Queues; readonly rival: Seeker | null } => {
  const clean = cancel(q, seeker.userId);
  const rival = clean.seekers.find((s) => sameQueue(s, seeker) && s.until > now) ?? null;
  if (rival) return { queues: cancel(clean, rival.userId), rival };
  return { queues: { ...clean, seekers: [...clean.seekers, seeker] }, rival: null };
};

// These drivers have a room now: out of the queue, and the code kept for their next poll.
export const found = (q: Queues, userIds: readonly string[], code: string, now: number): Queues =>
  userIds.reduce<Queues>((acc, userId) => {
    const rest = cancel(acc, userId);
    return { ...rest, found: [...rest.found, { userId, code, at: now }] };
  }, q);

// Drivers whose 14 s ran out: they get a crew driver.
export const due = (q: Queues, now: number): Seeker[] => q.seekers.filter((s) => s.until <= now);

// Couldn't seat a crew driver just now: wait a little and try again.
export const retryLater = (q: Queues, userId: string, now: number): Queues => ({
  ...q,
  seekers: q.seekers.map((s) => (s.userId === userId ? { ...s, until: now + RETRY_MS } : s)),
});

// Old "matched" answers nobody came back for.
export const prune = (q: Queues, now: number): Queues => ({ ...q, found: q.found.filter((f) => now - f.at < MATCHED_KEEP_MS) });

// How your search stands.
export const ticketOf = (q: Queues, userId: string): MatchTicket => {
  const room = q.found.find((f) => f.userId === userId);
  if (room) return { status: "matched", code: room.code };
  const s = q.seekers.find((x) => x.userId === userId);
  return s ? { status: "searching", tier: s.tier, stake: s.stake, until: s.until } : { status: "none" };
};

// When the Matchmaker should next wake: the first 14 s to run out, or the first old answer to drop.
export const nextWake = (q: Queues): number | null => {
  const times = [...q.seekers.map((s) => s.until), ...q.found.map((f) => f.at + MATCHED_KEEP_MS)];
  return times.length > 0 ? Math.min(...times) : null;
};
