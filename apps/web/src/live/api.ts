import {
  parseAuthError,
  parseBestRun,
  parseBestRunResult,
  parseReplay,
  parseGarageReport,
  parseMatchTicket,
  parseMe,
  parseFeed,
  parseNameCheck,
  parseProfile,
  parseRankings,
  type AuthError,
  type BestRun,
  type BestRunRequest,
  type BestRunResult,
  type Feed,
  type GarageReport,
  type MatchTicket,
  type Me,
  type OpenMatchRequest,
  type NameCheck,
  type Profile,
  type RankingDistance,
  type RaceReplay,
  type Rankings,
  type RepairRequest,
} from "@redline/shared";

// The account API from the browser's side (sign-in, the live garage, players). Every answer is parsed before the game uses it,
// and every failure comes back as a value (never a thrown error), so callers can't forget to handle it.

export type ApiFailure = {
  readonly ok: false;
  readonly error: AuthError | "network"; // network: no answer, or an answer we couldn't read
  readonly waitS?: number; // tooSoon / rateLimited: seconds until another code can be sent
};
export type ApiResult<T> = { readonly ok: true; readonly value: T } | ApiFailure;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

// One request → ApiResult. `parse` turns a good answer's body into T, or null if it's the wrong shape.
// Same-origin fetch sends the session cookie by itself: no headers needed for it.
const call = async <T>(path: string, init: RequestInit, parse: (body: unknown) => T | null): Promise<ApiResult<T>> => {
  try {
    const res = await fetch(path, init);
    const body: unknown = res.status === 204 ? null : await res.json().catch(() => null);
    if (res.ok) {
      const value = parse(body);
      return value !== null ? { ok: true, value } : { ok: false, error: "network" };
    }
    const waitS = isRecord(body) && typeof body.waitS === "number" ? body.waitS : undefined;
    return { ok: false, error: parseAuthError(body) ?? "network", ...(waitS !== undefined && { waitS }) };
  } catch {
    return { ok: false, error: "network" }; // offline, or the server is down
  }
};

const post = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

// GET /api/auth/me → who's signed in (401 signedOut if nobody)
export const fetchMe = (): Promise<ApiResult<Me>> => call("/api/auth/me", {}, parseMe);

// POST /api/auth/code → 204: a code is on its way
export const requestCode = (email: string): Promise<ApiResult<true>> => call("/api/auth/code", post({ email }), () => true);

// POST /api/auth/verify → Me, and the server sets the session cookie
export const verifyCode = (email: string, code: string): Promise<ApiResult<Me>> =>
  call("/api/auth/verify", post({ email, code }), parseMe);

// POST /api/auth/name → Me with the new name. bestRun: a guest's Beat My Run run, for the +250 CR sign-up bonus.
export const claimName = (name: string, bestRun: string | null = null): Promise<ApiResult<Me>> =>
  call("/api/auth/name", post({ name, bestRun }), parseMe);

// GET /api/auth/names/:name → { free }
export const checkName = (name: string): Promise<ApiResult<NameCheck>> =>
  call(`/api/auth/names/${encodeURIComponent(name)}`, {}, parseNameCheck);
// ── The live garage (the car check) ──

// GET /api/garage → your live garage and balance
export const fetchGarage = (): Promise<ApiResult<GarageReport>> => call("/api/garage", {}, parseGarageReport);

// POST /api/garage/repair → the garage after the fix (one part, or FIX BOTH in one go)
export const repairCar = (request: RepairRequest): Promise<ApiResult<GarageReport>> =>
  call("/api/garage/repair", post(request), parseGarageReport);

// ── Players: profiles, follows, challenges ──

// GET /api/players/me (yours, with TOP RIVALS) or /api/players/:id (theirs, as you see it)
export const fetchProfile = (id: string | "me"): Promise<ApiResult<Profile>> =>
  call(`/api/players/${encodeURIComponent(id)}`, {}, parseProfile);

// POST / DELETE /api/players/:id/follow → 204. One-way, no notifications.
export const setFollow = (id: string, on: boolean): Promise<ApiResult<true>> =>
  call(`/api/players/${encodeURIComponent(id)}/follow`, { method: on ? "POST" : "DELETE" }, () => true);

// What came of a challenge: sent (with when it runs out), they're offline, or it didn't go through.
export type ChallengeSent = { readonly ok: true; readonly expiresAt: number } | { readonly ok: false; readonly error: "offline" | "failed" };

// POST /api/players/:id/challenge { code }: the room you just made and are waiting in.
export const sendChallenge = async (id: string, code: string): Promise<ChallengeSent> => {
  try {
    const res = await fetch(`/api/players/${encodeURIComponent(id)}/challenge`, post({ code }));
    const body: unknown = await res.json().catch(() => null);
    if (res.ok && isRecord(body) && typeof body.expiresAt === "number") return { ok: true, expiresAt: body.expiresAt };
    return { ok: false, error: isRecord(body) && body.error === "offline" ? "offline" : "failed" };
  } catch {
    return { ok: false, error: "failed" };
  }
};

// DELETE /api/players/:id/challenge → 204: CANCEL
export const cancelChallenge = (id: string): Promise<ApiResult<true>> =>
  call(`/api/players/${encodeURIComponent(id)}/challenge`, { method: "DELETE" }, () => true);

// ── The FEED and RANKINGS tabs ──

// GET /api/feed → who's online, races right now, ON THE STRIP
export const fetchFeed = (): Promise<ApiResult<Feed>> => call("/api/feed", {}, parseFeed);

// GET /api/rankings/:distance → QUICKEST TODAY, with your own row
export const fetchRankings = (distance: RankingDistance): Promise<ApiResult<Rankings>> =>
  call(`/api/rankings/${distance}`, {}, parseRankings);

// ── Beat My Run and feed replays ──

// GET /api/best/:name → their best live ¼ mile run (the ghost). 404 no_best: they don't have one yet.
export const fetchBest = (name: string): Promise<ApiResult<BestRun>> => call(`/api/best/${encodeURIComponent(name)}`, {}, parseBestRun);

// POST /api/best/:name/runs → the server's own check of your run, and its id (the sign-up bonus asks for it)
export const postBestRun = (owner: string, run: BestRunRequest): Promise<ApiResult<BestRunResult>> =>
  call(`/api/best/${encodeURIComponent(owner)}/runs`, post(run), parseBestRunResult);

// GET /api/replays/races/:id (ON THE STRIP) or /api/replays/best/:id (a try at your best link)
export const fetchReplay = (kind: "races" | "best", id: string): Promise<ApiResult<RaceReplay>> =>
  call(`/api/replays/${kind}/${encodeURIComponent(id)}`, {}, parseReplay);

// ── Open matchmaking ──

// What FIND RACE and each poll come back with: the search as it stands, or why it couldn't start.
export type MatchAnswer = { readonly ok: true; readonly ticket: MatchTicket } | { readonly ok: false; readonly error: "cant_afford" | "network" };

const matchCall = async (init: RequestInit): Promise<MatchAnswer> => {
  try {
    const res = await fetch("/api/match", init);
    const body: unknown = await res.json().catch(() => null);
    if (!res.ok) return { ok: false, error: isRecord(body) && body.error === "cant_afford" ? "cant_afford" : "network" };
    const ticket = parseMatchTicket(body);
    return ticket ? { ok: true, ticket } : { ok: false, error: "network" };
  } catch {
    return { ok: false, error: "network" };
  }
};

// POST /api/match { carId, stake } → searching (until when) or matched (a room code to join)
export const findMatch = (request: OpenMatchRequest): Promise<MatchAnswer> => matchCall(post(request));

// GET /api/match → how the search stands
export const pollMatch = (): Promise<MatchAnswer> => matchCall({});

// DELETE /api/match → 204: CANCEL. Fire and forget: the queue drops you either way after 20 s.
export const cancelMatch = async (): Promise<void> => {
  await fetch("/api/match", { method: "DELETE" }).catch(() => undefined);
};

// ── Account: SIGN OUT and DELETE ACCOUNT ──

// POST /api/auth/signout → 204. This browser only.
export const signOut = (): Promise<ApiResult<true>> => call("/api/auth/signout", { method: "POST" }, () => true);

// DELETE /api/auth/me { name } → 204. The typed driver name is the confirmation; 400 badName if it doesn't match.
export const deleteAccount = (name: string): Promise<ApiResult<true>> =>
  call("/api/auth/me", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) }, () => true);
