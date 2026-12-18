// Login codes: the 6 digits we email. Shared code has no crypto of its own, so the caller passes in
// a source of random numbers (the server uses crypto.getRandomValues). That keeps this file pure and testable.

export const LOGIN_CODE_DIGITS = 6;
export const LOGIN_CODE_TTL_MS = 10 * 60 * 1000; // a code lives 10 minutes
export const LOGIN_CODE_MAX_TRIES = 5; // the 5th wrong guess kills it
export const LOGIN_CODE_RESEND_MS = 30 * 1000; // "Resend in 0:28" on the code screen counts down from this
export const LOGIN_CODES_PER_HOUR = 5; // per email, so nobody can flood someone's inbox
const HOUR_MS = 60 * 60 * 1000;

const CODE_SPACE = 10 ** LOGIN_CODE_DIGITS; // 1,000,000 possible codes
const UINT32_SPACE = 2 ** 32;
// The largest multiple of 1,000,000 that fits in a uint32. Draws at or above it are thrown away,
// so every code is exactly as likely as every other (plain `% 1e6` would favor low codes slightly).
const FAIR_LIMIT = UINT32_SPACE - (UINT32_SPACE % CODE_SPACE);

// Turns uint32 draws into a zero-padded code like "048172". Loops only on the rare unfair draw (~0.02%).
export const drawLoginCode = (nextUint32: () => number): string => {
  for (;;) {
    const n = nextUint32();
    if (Number.isInteger(n) && n >= 0 && n < FAIR_LIMIT) return String(n % CODE_SPACE).padStart(LOGIN_CODE_DIGITS, "0");
  }
};

// What the player typed → exactly 6 digits, or null. Spaces are dropped so a pasted "481 723" still works.
export const parseLoginCode = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const code = v.replace(/\s+/g, "");
  return /^\d+$/.test(code) && code.length === LOGIN_CODE_DIGITS ? code : null;
};

// What the server remembers about a code it sent (the code itself is stored only as a hash).
export type LoginCodeState = {
  readonly expiresAt: number; // ms since epoch
  readonly wrongTries: number;
};

export type LoginCodeStatus = "live" | "expired" | "locked";

export const newLoginCodeState = (now: number): LoginCodeState => ({ expiresAt: now + LOGIN_CODE_TTL_MS, wrongTries: 0 });

// Checked before every guess. Locked beats expired so the player is told the real reason.
export const loginCodeStatus = (state: LoginCodeState, now: number): LoginCodeStatus => {
  if (state.wrongTries >= LOGIN_CODE_MAX_TRIES) return "locked";
  return now >= state.expiresAt ? "expired" : "live";
};

// A wrong guess returns a new state with one more strike. Nothing is changed in place.
export const withWrongTry = (state: LoginCodeState): LoginCodeState => ({ ...state, wrongTries: state.wrongTries + 1 });

// Seconds left before another code may be sent for this email (0 means send is allowed).
export const resendWaitS = (lastSentAt: number, now: number): number =>
  Math.max(0, Math.ceil((lastSentAt + LOGIN_CODE_RESEND_MS - now) / 1000));

// When codes were last sent to one email. The hour window starts at the first code and resets after an hour.
export type SendHistory = {
  readonly lastSentAt: number;
  readonly windowStart: number;
  readonly windowCount: number; // codes sent since windowStart
};

// May we send another code? Yes comes with the history to save; no comes with the reason and the wait.
export type SendCheck =
  | { readonly ok: true; readonly next: SendHistory }
  | { readonly ok: false; readonly error: "tooSoon" | "rateLimited"; readonly waitS: number };

export const checkSend = (history: SendHistory | null, now: number): SendCheck => {
  if (!history) return { ok: true, next: { lastSentAt: now, windowStart: now, windowCount: 1 } }; // first code ever
  const wait = resendWaitS(history.lastSentAt, now);
  if (wait > 0) return { ok: false, error: "tooSoon", waitS: wait };
  const sameHour = now - history.windowStart < HOUR_MS;
  if (sameHour && history.windowCount >= LOGIN_CODES_PER_HOUR) {
    return { ok: false, error: "rateLimited", waitS: Math.ceil((history.windowStart + HOUR_MS - now) / 1000) };
  }
  return sameHour
    ? { ok: true, next: { lastSentAt: now, windowStart: history.windowStart, windowCount: history.windowCount + 1 } }
    : { ok: true, next: { lastSentAt: now, windowStart: now, windowCount: 1 } }; // a new hour: the count starts over
};