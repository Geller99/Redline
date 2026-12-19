import type { Tier } from "../cars/types";
import type { Service } from "../economy/garage";
import type { Difficulty } from "../sim/difficulty";
import type { Condition } from "../sim/drivers";
import type { InputType, RaceInput } from "../sim/inputs";
import type { RankStanding } from "../ranks/ranks";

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
  readonly open: boolean; // open matchmaking: closes for both when anyone leaves, never moves tier
};

// waiting: one player in · lobby: both in, 10 s timer running · racing · result: REMATCH or LEAVE
export type RoomPhase = "waiting" | "lobby" | "racing" | "result";

// One seat, as both players see it.
export type PlayerView = {
  readonly name: string;
  readonly carId: string;
  readonly condition: Condition; // this car's engine and tires, from the server garage
  readonly ready: boolean;
  readonly connected: boolean; // false: their connection dropped; they keep the seat for a while
  readonly rematch: boolean; // after a race: they asked for a rematch
  readonly carLocked: boolean; // picked a car in this pit stop: no more changes until the next race
  readonly crew: string | null; // a house crew driver's tag ("NIGHTSHIFT"); null for a person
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
  readonly expiresAt: number | null; // server time (ms) the room closes: waiting with nobody joining, or a result with no rematch (90 s)
};

// Frozen at the start, so both phones simulate exactly the same cars.
// ai: a crew seat, driven by the sim's AI at this level from the race seed (no taps). Absent or null: a person.
export type RacerSetup = { readonly carId: string; readonly condition: Condition; readonly ai?: Difficulty | null };

// Your rank before and after a race. The same twice when the race didn't count (nobody won).
export type RankChange = {
  readonly before: RankStanding;
  readonly after: RankStanding;
};

// The server's verdict.
export type LiveResult = {
  readonly winner: number | null; // seat; null if nobody finished
  readonly timesS: readonly (number | null)[];
  readonly marginM: number; // how far ahead the winner was at the line (0 for a forfeit)
  readonly forfeit: boolean; // a driver left or dropped mid-race: the one still racing won by default
  readonly paid: number; // what you won: the pot, or 0
  readonly credits: number; // your wallet after the race
  readonly rank: RankChange; // drives the rank bar, and old badge → new badge on a rank-up
};

// nobody joined in time · nobody took the rematch in time · you opened the room somewhere else · the host left
export type CloseReason = "expired" | "no_rematch" | "replaced" | "host_left";

// Something that happened in the room that the player should be told about (a banner on the track).
// left: someone left · joined: someone new is in · switched: a car change (the host's can move the room's tier)
// pitted: a repair. byYou: you did it (a confirmation, not news). Car changes and repairs clear both rematch offers.
export type RoomNotice =
  | {
      readonly kind: "left";
      readonly name: string; // who left
      readonly paid: number; // CR you received for it (half their stake if they left the lobby), or 0
      readonly roomClosed: boolean; // true: it was the host, the room is over and you're going back
    }
  | { readonly kind: "joined"; readonly name: string }
  | {
      readonly kind: "switched";
      readonly name: string; // who switched
      readonly byYou: boolean;
      readonly carId: string; // their new car
      readonly tier: Tier | null; // the room's new tier, if this switch moved it
      readonly yourCarId: string | null; // the tier moved and took your car with it: what you're in now
    }
  | { readonly kind: "pitted"; readonly name: string; readonly byYou: boolean; readonly service: Service };

export type ErrorCode =
  | "bad_message" | "not_found" | "room_full" | "wrong_tier" | "cant_afford" | "car_broken" | "not_now"
  | "car_locked" // one car change per pit stop
  | "rank_locked"; // a Kami car your best rank hasn't opened yet

// ── Game → server ──
export type ClientMessage =
  | { readonly type: "join"; readonly carId: string } // who you are comes from your session cookie, never from here
  | { readonly type: "car"; readonly carId: string } // lobby, or the pit lane between races (the host's can change the tier)
  | { readonly type: "repair"; readonly service: Service } // pit lane: fix your car, paid from your live wallet
  | { readonly type: "ready" }
  | { readonly type: "unready" }
  | { readonly type: "leave" }
  | { readonly type: "ping"; readonly sentAt: number } // clock sync
  | { readonly type: "echo"; readonly at: number } // answers the server's probe straight away, so it can time your ping
  | { readonly type: "tap"; readonly input: RaceInput } // the sim's own input format: nothing to translate
  | { readonly type: "beat"; readonly t: number } // heartbeat, 10×/s while racing: your race time
  | { readonly type: "rematch" };

// ── Server → game ──
export type ServerMessage =
  | { readonly type: "room"; readonly room: RoomView }
  | { readonly type: "pong"; readonly sentAt: number; readonly serverNow: number }
  | { readonly type: "probe"; readonly at: number } // the server timing your ping itself: echo `at` back at once
  | { readonly type: "start"; readonly seed: string; readonly startAt: number; readonly racers: readonly RacerSetup[] }
  | { readonly type: "oppTap"; readonly input: RaceInput }
  | { readonly type: "oppBeat"; readonly t: number }
  | { readonly type: "result"; readonly result: LiveResult }
  | { readonly type: "notice"; readonly notice: RoomNotice }
  | { readonly type: "closed"; readonly reason: CloseReason }
  | { readonly type: "error"; readonly code: ErrorCode };

// ── Checking what arrives ──
// Anything off the network starts as `unknown`. Each check below proves a shape before TS lets us use it.

const ID_MAX = 64;

// `v is X` is a type guard: when it returns true, TS treats v as X from then on.
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isFiniteNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= ID_MAX;
const isInputType = (v: unknown): v is InputType => v === "launch" || v === "shift" || v === "nos" || v === "downshift";
const isRaceInput = (v: unknown): v is RaceInput => isRecord(v) && isFiniteNumber(v.t) && isInputType(v.type);
export const isService = (v: unknown): v is Service => v === "rebuild" || v === "patch" || v === "newTires" || v === "usedTires";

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
    case "join":
      return isId(data.carId) ? { type: "join", carId: data.carId } : null;
    case "car":
      return isId(data.carId) ? { type: "car", carId: data.carId } : null;
    case "repair":
      return isService(data.service) ? { type: "repair", service: data.service } : null;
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
    case "echo":
      return isFiniteNumber(data.at) ? { type: "echo", at: data.at } : null;
    case "tap":
      return isRaceInput(data.input) ? { type: "tap", input: { t: data.input.t, type: data.input.type } } : null;
    case "beat":
      return isFiniteNumber(data.t) ? { type: "beat", t: data.t } : null;
    default:
      return null; // unknown type
  }
};