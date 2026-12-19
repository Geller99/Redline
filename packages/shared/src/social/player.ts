import { addNotice, liveNotices, parseBestNotice, type BestNotice } from "../best/best";
import { ENTRY_FEES } from "../economy/series";
import type { RoomSettings } from "../live/protocol";
import { LIVE_DISTANCES_M } from "../live/settings";
import { DIFFICULTIES, type Difficulty, isPlayerDifficulty } from "../sim/difficulty";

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

// FOR YOU: what's waiting for you. Challenges first (they run out), then tries at your best link, newest first.
// The tab badge counts challenges and beats you haven't seen; misses never count.
export type ForYouItem =
  | { readonly kind: "challenge"; readonly challenge: Challenge }
  | { readonly kind: "best"; readonly notice: BestNotice }; // "Kay beat your run" / "Lee missed your run"

// What a hub keeps between visits.
export type HubState = {
  readonly lastSeen: number | null; // when their last socket closed; null: never online
  readonly challenges: readonly Challenge[]; // sent to them, still waiting
  readonly notices: readonly BestNotice[]; // tries at their best link, newest first (kept a week, 10 at most)
};

export const EMPTY_HUB: HubState = { lastSeen: null, challenges: [], notices: [] };

// A hub stored before P6 has no notices: fill in what's missing.
export const loadedHub = (stored: Partial<HubState> | undefined): HubState => ({ ...EMPTY_HUB, ...stored });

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

export const forYouItems = (state: HubState, now: number): readonly ForYouItem[] => [
  ...liveChallenges(state, now).map((challenge): ForYouItem => ({ kind: "challenge", challenge })),
  ...liveNotices(state.notices, now).map((notice): ForYouItem => ({ kind: "best", notice })),
];

// Someone raced your best link: it goes to the top of your tries. (Stored whether you're online or not.)
export const addBestNotice = (state: HubState, notice: BestNotice, now: number): HubState => ({
  ...state,
  notices: addNotice(state.notices, notice, now),
});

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
const isDifficulty = isPlayerDifficulty; // players never pick the house level

// Room settings inside a challenge: the same values a room can be made with.
const parseSettings = (v: unknown): RoomSettings | null => {
  if (!isRecord(v)) return null;
  const { finishM, difficulty, stake, tier } = v;
  if (typeof finishM !== "number" || !LIVE_DISTANCES_M.includes(finishM) || !isDifficulty(difficulty)) return null;
  if (typeof stake !== "number" || !STAKES.includes(stake)) return null;
  if (tier !== "street" && tier !== "sport" && tier !== "elite" && tier !== "kami") return null;
  return { finishM, difficulty, stake, tier, open: false }; // challenges are private rooms
};

const parseChallenge = (v: unknown): Challenge | null => {
  if (!isRecord(v)) return null;
  const { fromId, fromName, code, sentAt, expiresAt } = v;
  const settings = parseSettings(v.settings);
  if (typeof fromId !== "string" || typeof fromName !== "string" || typeof code !== "string" || !ROOM_CODE_PATTERN.test(code)) return null;
  if (!settings || !isTime(sentAt) || !isTime(expiresAt)) return null;
  return { fromId, fromName, code, settings, sentAt, expiresAt };
};

const parseForYouItem = (item: unknown): ForYouItem | null => {
  if (!isRecord(item)) return null;
  if (item.kind === "challenge") {
    const challenge = parseChallenge(item.challenge);
    return challenge && { kind: "challenge", challenge };
  }
  if (item.kind === "best") {
    const notice = parseBestNotice(item.notice);
    return notice && { kind: "best", notice };
  }
  return null;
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
    const items = data.items.map(parseForYouItem);
    return items.every((i): i is ForYouItem => i !== null) ? { type: "forYou", items } : null;
  }
  if (data.type === "challengeEnded" && typeof data.toId === "string" && (data.reason === "expired" || data.reason === "cancelled")) {
    return { type: "challengeEnded", toId: data.toId, reason: data.reason };
  }
  return null;
};
