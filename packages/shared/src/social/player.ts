import { ENTRY_FEES } from "../economy/series";
import type { RoomSettings } from "../live/protocol";
import { LIVE_DISTANCES_M } from "../live/settings";
import { DIFFICULTIES, type Difficulty } from "../sim/difficulty";

// One PlayerHub per driver (a Durable Object keyed by user id): are they online, and what's waiting
// for them in FOR YOU. The rules are pure functions here; the hub only stores, sends and wakes up.

export const CHALLENGE_MS = 60_000; // a challenge waits 60 s for an answer
export const ROOM_CODE_PATTERN = /^\d{5}$/;

// "Jay challenged you · ¼ mile · Sport · 50 CR · 0:48 left · JOIN"
export type Challenge = {
  readonly fromId: string;
  readonly fromName: string;
  readonly code: string; // the challenger's room: JOIN joins it
  readonly settings: RoomSettings;
  readonly sentAt: number;
  readonly expiresAt: number;
};

// FOR YOU: what's waiting for you, newest first. The tab badge counts these.
// (P6 adds "Kay beat your best".)
export type ForYouItem = { readonly kind: "challenge"; readonly challenge: Challenge };

// What a hub keeps between visits.
export type HubState = {
  readonly lastSeen: number | null; // when their last socket closed; null: never online
  readonly challenges: readonly Challenge[]; // sent to them, still waiting
};

export const EMPTY_HUB: HubState = { lastSeen: null, challenges: [] };

// Online status, as a profile shows it: "● ONLINE" or "Seen 2h ago".
export type Presence = {
  readonly online: boolean;
  readonly lastSeen: number | null;
};

// ── The hub's rules ──

// Only challenges still waiting.
export const liveChallenges = (state: HubState, now: number): readonly Challenge[] =>
  state.challenges.filter((c) => c.expiresAt > now);

// A new challenge. One per challenger at a time: a second one replaces the first. Expired ones go.
export const addChallenge = (state: HubState, challenge: Challenge, now: number): HubState => ({
  ...state,
  challenges: [challenge, ...liveChallenges(state, now).filter((c) => c.fromId !== challenge.fromId)],
});

// The challenger cancelled (or their room filled): it's gone from FOR YOU.
export const removeChallenge = (state: HubState, fromId: string, now: number): HubState => ({
  ...state,
  challenges: liveChallenges(state, now).filter((c) => c.fromId !== fromId),
});

export const forYouItems = (state: HubState, now: number): readonly ForYouItem[] =>
  liveChallenges(state, now).map((challenge) => ({ kind: "challenge", challenge }));

// When the hub should wake up to drop the next challenge that runs out (null: nothing waiting).
export const nextHubAlarm = (state: HubState): number | null =>
  state.challenges.length === 0 ? null : Math.min(...state.challenges.map((c) => c.expiresAt));

// A challenge from `from` to someone, for their room `code`.
export const newChallenge = (fromId: string, fromName: string, code: string, settings: RoomSettings, now: number): Challenge => ({
  fromId, fromName, code, settings, sentAt: now, expiresAt: now + CHALLENGE_MS,
});

// ── The hub's socket: server → browser only (the browser never needs to say anything) ──

export type HubMessage =
  | { readonly type: "forYou"; readonly items: readonly ForYouItem[] } // sent on connect and whenever it changes
  | { readonly type: "challengeEnded"; readonly toId: string; readonly reason: ChallengeEnd }; // to the challenger

// declined isn't a thing: an unanswered challenge simply runs out.
export type ChallengeEnd = "expired" | "cancelled";

// ── Bodies that cross the boundary ──

// POST /api/players/:id/challenge { code }: the room you just made (its settings come from the room itself)
export const parseChallengeRequest = (body: unknown): { readonly code: string } | null => {
  if (typeof body !== "object" || body === null) return null;
  const code = (body as Record<string, unknown>).code;
  return typeof code === "string" && ROOM_CODE_PATTERN.test(code) ? { code } : null;
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

const STAKES: readonly number[] = ENTRY_FEES;
const isDifficulty = (v: unknown): v is Difficulty => typeof v === "string" && v in DIFFICULTIES;

// Room settings inside a challenge: the same values a room can be made with.
const parseSettings = (v: unknown): RoomSettings | null => {
  if (!isRecord(v)) return null;
  const { finishM, difficulty, stake, tier } = v;
  if (typeof finishM !== "number" || !LIVE_DISTANCES_M.includes(finishM) || !isDifficulty(difficulty)) return null;
  if (typeof stake !== "number" || !STAKES.includes(stake)) return null;
  if (tier !== "street" && tier !== "sport" && tier !== "elite") return null;
  return { finishM, difficulty, stake, tier };
};

const parseChallenge = (v: unknown): Challenge | null => {
  if (!isRecord(v)) return null;
  const { fromId, fromName, code, sentAt, expiresAt } = v;
  const settings = parseSettings(v.settings);
  if (typeof fromId !== "string" || typeof fromName !== "string" || typeof code !== "string" || !ROOM_CODE_PATTERN.test(code)) return null;
  if (!settings || !isTime(sentAt) || !isTime(expiresAt)) return null;
  return { fromId, fromName, code, settings, sentAt, expiresAt };
};

// Server → browser over the hub socket. Our own server sends it, but it's still checked like everything else.
export const parseHubMessage = (text: string): HubMessage | null => {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;
  if (data.type === "forYou" && Array.isArray(data.items)) {
    const items = data.items.map((item) => (isRecord(item) && item.kind === "challenge" ? parseChallenge(item.challenge) : null));
    return items.every((c): c is Challenge => c !== null) ? { type: "forYou", items: items.map((challenge) => ({ kind: "challenge", challenge })) } : null;
  }
  if (data.type === "challengeEnded" && typeof data.toId === "string" && (data.reason === "expired" || data.reason === "cancelled")) {
    return { type: "challengeEnded", toId: data.toId, reason: data.reason };
  }
  return null;
};
