import type { Tier } from "../cars/types";
import type { Difficulty } from "../sim/difficulty";
import type { Condition } from "../sim/drivers";
import type { InputType, RaceInput } from "../sim/inputs";

// The live protocol: every message the game and the server send each other over a room's WebSocket.
// Written once, imported by both sides, so a misspelled message is a compile error, not a silent bug.
// Messages travel as JSON text. The `type` field says which message it is.

// ── The room ──

// Locked when the room is created, from the creator's picks.
export type RoomSettings = {
  readonly finishM: number;
  readonly difficulty: Difficulty;
  readonly tier: Tier; // from the creator's car: both players race a car from this tier
  readonly stake: number; // CR each player puts in
};

// waiting: one player in · lobby: both in, 10 s timer running · racing · result: REMATCH or LEAVE
export type RoomPhase = "waiting" | "lobby" | "racing" | "result";

// One seat, as both players see it.
export type PlayerView = {
  readonly name: string;
  readonly carId: string;
  readonly condition: Condition; // this car's engine and tires, from the server garage
  readonly ready: boolean;
  readonly connected: boolean; // false: their socket closed (the host can be away sharing the link)
  readonly rematch: boolean; // after a race: they asked for a rematch
};

// The whole room as one player sees it. Sent again whenever anything changes.
export type RoomView = {
  readonly code: string;
  readonly settings: RoomSettings;
  readonly phase: RoomPhase;
  readonly players: readonly PlayerView[]; // seat 0 is the creator
  readonly you: number; // your seat
  readonly credits: number; // your live wallet; only you see it
  readonly pot: number; // what the winner takes: both stakes minus the house tax
  readonly startsAt: number | null; // server time (ms) when the lobby timer runs out
  readonly expiresAt: number | null; // server time (ms) the room closes: waiting with nobody joining, or a result with no rematch
};

// Frozen at the start, so both phones simulate exactly the same cars.
export type RacerSetup = { readonly carId: string; readonly condition: Condition };

// The server's verdict.
export type LiveResult = {
  readonly winner: number | null; // seat; null if nobody finished
  readonly timesS: readonly (number | null)[];
  readonly marginM: number; // how far ahead the winner was at the line (0 for a forfeit)
  readonly forfeit: boolean; // a driver quit mid-race: the one still racing won by default
  readonly paid: number; // what you won: the pot, or 0
  readonly credits: number; // your wallet after the race
};

// nobody joined in time · nobody took the rematch in time · you opened the room somewhere else · the host left
export type CloseReason = "expired" | "no_rematch" | "replaced" | "host_left";

// Something that happened in the room that the player should be told about.
export type RoomNotice = {
  readonly kind: "left";
  readonly name: string; // who left
  readonly paid: number; // CR you received for it (half their stake if they left the lobby), or 0
  readonly roomClosed: boolean; // true: it was the host, the room is over and you're going back
};

export type ErrorCode = "bad_message" | "not_found" | "room_full" | "wrong_tier" | "cant_afford" | "car_broken" | "not_now";

// ── Game → server ──
export type ClientMessage =
  | { readonly type: "join"; readonly playerId: string; readonly name: string; readonly carId: string }
  | { readonly type: "car"; readonly carId: string }
  | { readonly type: "ready" }
  | { readonly type: "unready" }
  | { readonly type: "leave" } // also how a rematch is cancelled or declined
  | { readonly type: "ping"; readonly sentAt: number } // clock sync: the server answers with its time
  | { readonly type: "tap"; readonly input: RaceInput } // the sim's own input format: nothing to translate
  | { readonly type: "beat"; readonly t: number } // heartbeat, 10×/s while racing: 3 s without one and you've quit
  | { readonly type: "rematch" };

// ── Server → game ──
export type ServerMessage =
  | { readonly type: "room"; readonly room: RoomView }
  | { readonly type: "pong"; readonly sentAt: number; readonly serverNow: number }
  | { readonly type: "start"; readonly seed: string; readonly startAt: number; readonly racers: readonly RacerSetup[] }
  | { readonly type: "oppTap"; readonly input: RaceInput }
  | { readonly type: "oppBeat"; readonly t: number }
  | { readonly type: "result"; readonly result: LiveResult }
  | { readonly type: "notice"; readonly notice: RoomNotice }
  | { readonly type: "closed"; readonly reason: CloseReason }
  | { readonly type: "error"; readonly code: ErrorCode };

// ── Checking what arrives ──
// Anything off the network starts as `unknown`. Each check below proves a shape before TS lets us use it.

export const NAME_MAX = 16;
const ID_MAX = 64;

// `v is X` is a type guard: when it returns true, TS treats v as X from then on.
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isFiniteNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= ID_MAX;
const isInputType = (v: unknown): v is InputType => v === "launch" || v === "shift" || v === "nos" || v === "downshift";
const isRaceInput = (v: unknown): v is RaceInput => isRecord(v) && isFiniteNumber(v.t) && isInputType(v.type);

// Trims and collapses spaces. Null if empty or too long.
const cleanName = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const name = v.trim().replace(/\s+/g, " ");
  return name.length > 0 && name.length <= NAME_MAX ? name : null;
};

// Raw text from the socket → a valid message, or null. Builds a fresh object each time,
// so extra fields a client sneaks in never reach the room.
export const parseClientMessage = (text: string): ClientMessage | null => {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null; // not JSON
  }
  if (!isRecord(data)) return null;

  switch (data.type) {
    case "join": {
      const name = cleanName(data.name);
      return name !== null && isId(data.playerId) && isId(data.carId)
        ? { type: "join", playerId: data.playerId, name, carId: data.carId }
        : null;
    }
    case "car":
      return isId(data.carId) ? { type: "car", carId: data.carId } : null;
    case "ready":
      return { type: "ready" };
    case "unready":
      return { type: "unready" };
    case "leave":
      return { type: "leave" };
    case "rematch":
      return { type: "rematch" };
    case "ping":
      return isFiniteNumber(data.sentAt) ? { type: "ping", sentAt: data.sentAt } : null;
    case "tap":
      return isRaceInput(data.input) ? { type: "tap", input: { t: data.input.t, type: data.input.type } } : null;
    case "beat":
      return isFiniteNumber(data.t) ? { type: "beat", t: data.t } : null;
    default:
      return null; // unknown type
  }
};