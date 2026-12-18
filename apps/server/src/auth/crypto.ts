// Random values and hashes, from the Web Crypto API built into Workers (and browsers).

// n random bytes.
const randomBytes = (n: number): Uint8Array => crypto.getRandomValues(new Uint8Array(n));

const toHex = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

// Base64url: base64 with - and _ instead of + and /, no padding. Safe in cookies and URLs.
const toBase64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

// A new user id: 16 random bytes as hex (32 characters).
export const newUserId = (): string => toHex(randomBytes(16));

// A session token: 32 random bytes (256 bits). Far too many possibilities to guess.
export const newSessionToken = (): string => toBase64Url(randomBytes(32));

// One random uint32, the source drawLoginCode needs.
export const randomUint32 = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

// SHA-256 as hex. What we store instead of tokens and codes: the hash proves a match without keeping the secret.
export const sha256 = async (text: string): Promise<string> =>
  toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));

// A login code's hash is tied to its email, so the same 6 digits sent to two people hash differently.
export const loginCodeHash = (email: string, code: string): Promise<string> => sha256(`${email}:${code}`);