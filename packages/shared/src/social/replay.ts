import { roster } from "../cars/roster";
import { parseTaps } from "../best/best";
import { DIFFICULTIES, type Difficulty } from "../sim/difficulty";
import { createAiDriver } from "../sim/ai";
import { createHumanDriver, type Condition } from "../sim/drivers";
import type { InputLog } from "../sim/inputs";
import type { RaceSetup } from "../sim/race";
import { parseFeedDriver, type FeedDriver } from "./feed";

// Feed replays (FeedEvent): a saved race, re-simulated on the phone from its tap logs. Nothing is streamed:
// the server sends who drove what and every tap, and the same sim plays it back exactly.
// A race from ON THE STRIP, or a try at your best link (FOR YOU's ▶ REPLAY), arrives in the same shape.
// GET /api/replays/races/:id · GET /api/replays/best/:id → RaceReplay

export type ReplayDriver = {
  readonly driver: FeedDriver; // id null: a guest, or a deleted account
  readonly carId: string;
  readonly condition: Condition; // the car as it was at the start
  readonly taps: InputLog;
  readonly timeS: number | null;
  readonly following: boolean | null; // do you follow them? null: you, a guest, or a deleted account (no + FOLLOW)
  readonly ai?: Difficulty | null; // a crew driver: driven by the AI at this level from the seed (no taps)
};

export type RaceReplay = {
  readonly id: string;
  readonly kind: "race" | "best"; // best: a try at someone's best link (the second driver is the ghost)
  readonly at: number; // when it finished (ms): "2M AGO"
  readonly finishM: number;
  readonly difficulty: Difficulty;
  readonly seed: string;
  readonly drivers: readonly [ReplayDriver, ReplayDriver];
};

// Who to follow with the camera: the winner (the quicker time). A tie or no times: the first driver.
export const replayLead = (replay: RaceReplay): 0 | 1 => {
  const [a, b] = replay.drivers.map((d) => d.timeS ?? Infinity) as [number, number];
  return b < a ? 1 : 0;
};

// The replay as a race the canvas can run: both cars driven by their saved taps (a crew car by the AI,
// exactly as it drove live). Throws on an unknown car.
export const replaySetup = (replay: RaceReplay): RaceSetup => ({
  seed: replay.seed,
  finishM: replay.finishM,
  racers: replay.drivers.map((d) => {
    const car = roster.find((c) => c.id === d.carId);
    if (!car) throw new Error(`Unknown car ${d.carId}`);
    if (d.ai) return { kind: "ai", driver: createAiDriver(car, d.ai), difficulty: d.ai };
    return { kind: "human", driver: createHumanDriver(car, replay.difficulty, d.condition), inputs: d.taps };
  }),
});

// ── Checking what crosses the boundary ──

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;

const parseReplayDriver = (v: unknown): ReplayDriver | null => {
  if (!isRecord(v) || typeof v.carId !== "string" || !roster.some((c) => c.id === v.carId)) return null;
  const driver = parseFeedDriver(v.driver);
  const taps = parseTaps(v.taps);
  const c = v.condition;
  const condition = isRecord(c) && isTime(c.engineHealth) && isTime(c.tireHealth) ? { engineHealth: c.engineHealth, tireHealth: c.tireHealth } : null;
  const timeS = v.timeS === null ? null : isTime(v.timeS) ? v.timeS : undefined;
  const following = v.following === null || typeof v.following === "boolean" ? v.following : undefined;
  const ai = v.ai === undefined || v.ai === null ? null : typeof v.ai === "string" && v.ai in DIFFICULTIES ? (v.ai as Difficulty) : undefined;
  if (!driver || !taps || !condition || timeS === undefined || following === undefined || ai === undefined) return null;
  return { driver, carId: v.carId, condition, taps, timeS, following, ...(ai && { ai }) };
};

export const parseReplay = (v: unknown): RaceReplay | null => {
  if (!isRecord(v) || typeof v.id !== "string" || (v.kind !== "race" && v.kind !== "best")) return null;
  if (!isTime(v.at) || !isTime(v.finishM) || v.finishM <= 0 || typeof v.seed !== "string") return null;
  if (typeof v.difficulty !== "string" || !(v.difficulty in DIFFICULTIES) || !Array.isArray(v.drivers) || v.drivers.length !== 2) return null;
  const a = parseReplayDriver(v.drivers[0]);
  const b = parseReplayDriver(v.drivers[1]);
  if (!a || !b) return null;
  return { id: v.id, kind: v.kind, at: v.at, finishM: v.finishM, difficulty: v.difficulty as Difficulty, seed: v.seed, drivers: [a, b] };
};
