import {
  parseAuthError,
  parseGarageReport,
  parseMe,
  parseNameCheck,
  type AuthError,
  type GarageReport,
  type Me,
  type NameCheck,
  type RepairRequest,
} from "@redline/shared";

// The account API from the browser's side (sign-in, and the live garage). Every answer is parsed before the game uses it,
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

// POST /api/auth/name → Me with the new name
export const claimName = (name: string): Promise<ApiResult<Me>> => call("/api/auth/name", post({ name }), parseMe);

// GET /api/auth/names/:name → { free }
export const checkName = (name: string): Promise<ApiResult<NameCheck>> =>
  call(`/api/auth/names/${encodeURIComponent(name)}`, {}, parseNameCheck);
// ── The live garage (the car check) ──

// GET /api/garage → your live garage and balance
export const fetchGarage = (): Promise<ApiResult<GarageReport>> => call("/api/garage", {}, parseGarageReport);

// POST /api/garage/repair → the garage after the fix (one part, or FIX BOTH in one go)
export const repairCar = (request: RepairRequest): Promise<ApiResult<GarageReport>> =>
  call("/api/garage/repair", post(request), parseGarageReport);
