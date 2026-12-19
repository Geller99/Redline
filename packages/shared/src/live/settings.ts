import { roster } from "../cars/roster";
import { ENTRY_FEES } from "../economy/series";
import { DIFFICULTIES, type Difficulty, isPlayerDifficulty } from "../sim/difficulty";
import type { RoomPhase, RoomSettings } from "./protocol";

// ⅛, ¼ and ½ mile: the same distances as the offline picker.
export const LIVE_DISTANCES_M: readonly number[] = [201.168, 402.336, 804.672];

// What the game sends to POST /api/rooms: the creator's picks.
export type CreateRoomRequest = {
  readonly finishM: number;
  readonly difficulty: Difficulty;
  readonly stake: number;
  readonly carId: string; // the creator's car: its tier becomes the room's tier
};

const isDifficulty = isPlayerDifficulty; // players never pick the house level
const STAKES: readonly number[] = ENTRY_FEES; // widen the exact tuple to plain numbers, so .includes takes any number

// Checks a create-room request and turns it into the room's locked settings. Null if anything's off.
export const parseCreateRoom = (data: unknown): RoomSettings | null => {
  if (typeof data !== "object" || data === null) return null;
  const d = data as Record<string, unknown>;
  const car = roster.find((c) => c.id === d.carId);
  if (!car || !isDifficulty(d.difficulty)) return null;
  if (typeof d.finishM !== "number" || !LIVE_DISTANCES_M.includes(d.finishM)) return null;
  if (typeof d.stake !== "number" || !STAKES.includes(d.stake)) return null;
  return { finishM: d.finishM, difficulty: d.difficulty, tier: car.tier, stake: d.stake, open: false };
};

// What GET /api/rooms/:code answers: enough for a joiner to pick a car of the right tier before joining.
export type RoomInfo = {
  readonly settings: RoomSettings;
  readonly players: number;
  readonly phase: RoomPhase;
  readonly hostName?: string | null; // who made it: the invite link's preview card says "HAVOC wants a race"
};