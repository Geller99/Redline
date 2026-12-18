import { create } from "zustand";
import type { RaceConfig } from "../game/races";

// Best times live apart from the wallet: they're your records, not money.
// One store for the whole app, so an offline finish and a live result write the same records
// (two copies could each save a stale map over the other's new best).
const STORAGE_KEY = "redline-bests-v1";

// "corvette-z06|402|sport" → 11.482
type Bests = Readonly<Record<string, number>>;

// What a record is kept by: car, distance and difficulty, like V19. A live room has the same three.
export type BestKey = Pick<RaceConfig, "carId" | "distanceM" | "difficulty">;

export type BestTimes = {
  readonly bestFor: (key: BestKey) => number | null;
  readonly record: (key: BestKey, timeS: number) => boolean; // true on a new best
};

const keyFor = ({ carId, distanceM, difficulty }: BestKey): string => `${carId}|${Math.round(distanceM)}|${difficulty}`;

const isBests = (data: unknown): data is Bests =>
  typeof data === "object" &&
  data !== null &&
  Object.values(data).every((t) => typeof t === "number" && Number.isFinite(t) && t > 0);

const load = (): Bests => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const data: unknown = raw ? JSON.parse(raw) : null;
    return isBests(data) ? data : {};
  } catch {
    return {};
  }
};

type BestStore = BestTimes & { readonly bests: Bests };

// The store itself. Outside React (the live room's result handler) use useBests.getState().
export const useBests = create<BestStore>()((set, get) => ({
  bests: load(),
  bestFor: (key) => get().bests[keyFor(key)] ?? null,
  record: (key, timeS) => {
    const k = keyFor(key);
    const old = get().bests[k];
    if (old !== undefined && old <= timeS) return false;
    const next = { ...get().bests, [k]: timeS };
    set({ bests: next });
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Private mode or full storage: the record still counts for this visit.
    }
    return true;
  },
}));

// The hook the race session uses. Subscribing to `bests` re-renders the session when a record changes.
export const useBestTimes = (): BestTimes => {
  useBests((s) => s.bests);
  const { bestFor, record } = useBests.getState();
  return { bestFor, record };
};
