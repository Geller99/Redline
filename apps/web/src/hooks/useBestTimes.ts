import { useRef, useState } from "react";
import type { RaceConfig } from "../game/races";

// Best times live apart from the wallet: they're your records, not money.
const STORAGE_KEY = "redline-bests-v1";

// "corvette-z06|402|sport" → 11.482
type Bests = Readonly<Record<string, number>>;

export type BestTimes = {
  readonly bestFor: (config: RaceConfig) => number | null;
  readonly record: (config: RaceConfig, timeS: number) => boolean; // true on a new best
};

// One record per car, distance and difficulty, like V19.
const keyFor = ({ carId, distanceM, difficulty }: RaceConfig): string =>
  `${carId}|${Math.round(distanceM)}|${difficulty}`;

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

export const useBestTimes = (): BestTimes => {
  const [bests, setBests] = useState<Bests>(load);
  const latest = useRef(bests);

  const bestFor = (config: RaceConfig): number | null => bests[keyFor(config)] ?? null;

  const record = (config: RaceConfig, timeS: number): boolean => {
    const key = keyFor(config);
    const old = latest.current[key];
    if (old !== undefined && old <= timeS) return false;
    const next = { ...latest.current, [key]: timeS };
    latest.current = next;
    setBests(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Private mode or full storage: the record still counts for this visit.
    }
    return true;
  };

  return { bestFor, record };
};