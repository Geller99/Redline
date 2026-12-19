// The sign-in API's contract: what the browser sends, what the server answers, and a parser for each.
// Both sides import these, so a change here shows up as a type error on whichever side forgot it.
import { parseRank, type Rank } from "../ranks/ranks";
import { parseDriverName } from "./names";
import { parseLoginCode } from "./loginCode";

// Every amount of money says which currency it is. CR only for now; Solana adds more later.
export const CURRENCIES = ["CR"] as const;
export type Currency = (typeof CURRENCIES)[number]; // "CR" — the type follows the list automatically

export const EMAIL_MAX = 254; // the longest address email standards allow

// ── Browser → server bodies ──
export type CodeRequest = { readonly email: string }; // POST /api/auth/code
export type VerifyRequest = { readonly email: string; readonly code: string }; // POST /api/auth/verify
// POST /api/auth/name (new accounts only). bestRun: the Beat My Run run a guest just made, for the sign-up bonus.
export type NameRequest = { readonly name: string; readonly bestRun: string | null };

// ── Server → browser ──
// The signed-in player. name is null until a new account picks one (the AccName screen).
export type Me = {
  readonly id: string;
  readonly name: string | null;
  readonly balance: number;
  readonly currency: Currency;
  readonly email?: string | null; // the address you sign in with (PROFILE's ACCOUNT block)
  readonly peak?: Rank; // the best rank you've ever reached: which Kami cars are open to you
};

// DELETE /api/auth/me { name }: you type your driver name to confirm (case ignored).
export type DeleteRequest = { readonly name: string };

// Every way a sign-in call can fail. The browser turns each into a message on the right screen.
export const AUTH_ERRORS = [
  "badEmail", // not an email address
  "badCode", // not 6 digits
  "wrongCode", // 6 digits, but not the code we sent
  "expired", // older than 10 minutes, or none was sent
  "locked", // 5 wrong tries
  "tooSoon", // asked for a new code before the resend wait ran out
  "rateLimited", // too many codes for this email
  "emailFailed", // the email service didn't take the message
  "badName", // breaks the name rules
  "nameTaken", // another driver has it (case ignored)
  "nameSet", // this account already has a name
  "signedOut", // no valid session cookie
] as const;
export type AuthError = (typeof AUTH_ERRORS)[number];
export type AuthErrorBody = {
  readonly error: AuthError;
  readonly waitS?: number; // tooSoon / rateLimited: seconds until another code can be sent
};

// GET /api/auth/names/:name → is it free? (the "✓ Havoc is free" line on the name screen)
export type NameCheck = { readonly free: boolean };

// ── Checking what arrives ──
// `v is X` is a type guard: when it returns true, TS treats v as X from then on.
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isCurrency = (v: unknown): v is Currency => CURRENCIES.some((c) => c === v);
const isAuthError = (v: unknown): v is AuthError => AUTH_ERRORS.some((e) => e === v);

// Something@something.something, no spaces. Trimmed and lowercased, so "Havoc@Mail.com " and
// "havoc@mail.com" are one account. The emailed code is the real proof the address works.
export const parseEmail = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const email = v.trim().toLowerCase();
  return email.length <= EMAIL_MAX && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
};

// Each parser builds a fresh object, so extra fields a client sneaks in never get through.
export const parseCodeRequest = (v: unknown): CodeRequest | null => {
  if (!isRecord(v)) return null;
  const email = parseEmail(v.email);
  return email ? { email } : null;
};

export const parseVerifyRequest = (v: unknown): VerifyRequest | null => {
  if (!isRecord(v)) return null;
  const email = parseEmail(v.email);
  const code = parseLoginCode(v.code);
  return email && code ? { email, code } : null;
};

export const parseNameRequest = (v: unknown): NameRequest | null => {
  if (!isRecord(v)) return null;
  const name = parseDriverName(v.name);
  const bestRun = typeof v.bestRun === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(v.bestRun) ? v.bestRun : null; // a bad id just earns no bonus
  return name ? { name, bestRun } : null;
};

// The browser checks the server's answer too: a bad deploy should fail loudly here, not deep in the UI.
export const parseMe = (v: unknown): Me | null => {
  if (!isRecord(v)) return null;
  const { id, name, balance, currency, email, peak } = v;
  if (typeof id !== "string" || id.length === 0) return null;
  const cleanName = name === null ? null : parseDriverName(name);
  if (name !== null && cleanName === null) return null; // a name is either missing (null) or valid
  if (typeof balance !== "number" || !Number.isInteger(balance)) return null;
  if (!isCurrency(currency)) return null;
  if (email !== undefined && email !== null && typeof email !== "string") return null;
  const peakRank = parseRank(peak);
  return { id, name: cleanName, balance, currency, ...(typeof email === "string" && { email }), ...(peakRank && { peak: peakRank }) };
};

export const parseAuthError = (v: unknown): AuthError | null => (isRecord(v) && isAuthError(v.error) ? v.error : null);

export const parseNameCheck = (v: unknown): NameCheck | null =>
  isRecord(v) && typeof v.free === "boolean" ? { free: v.free } : null;