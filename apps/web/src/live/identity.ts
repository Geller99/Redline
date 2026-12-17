import { NAME_MAX } from "@redline/shared";

// Who you are in live races: a random ID made once per device, and the name you type.
// No accounts yet: clearing site data makes you a new player.
const KEY = "redline-player";

export type Identity = { readonly playerId: string; readonly name: string };

// 16 random bytes as hex. (crypto.randomUUID only works on https or localhost; this works everywhere.)
const newId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

const read = (): Partial<Identity> => {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return typeof data === "object" && data !== null ? (data as Partial<Identity>) : {};
  } catch {
    return {};
  }
};

const write = (identity: Identity): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify(identity));
  } catch {
    // storage blocked (private mode on some phones): you just get a new ID next visit
  }
};

// Your identity, created on first use. Until you type a name you're "Driver" plus 4 characters of your ID.
export const getIdentity = (): Identity => {
  const saved = read();
  const playerId = typeof saved.playerId === "string" && saved.playerId ? saved.playerId : newId();
  const name = typeof saved.name === "string" && saved.name ? saved.name : `Driver ${playerId.slice(0, 4).toUpperCase()}`;
  const identity = { playerId, name };
  write(identity);
  return identity;
};

export const setName = (name: string): Identity => {
  const identity = { ...getIdentity(), name: name.trim().replace(/\s+/g, " ").slice(0, NAME_MAX) };
  write(identity);
  return identity;
};