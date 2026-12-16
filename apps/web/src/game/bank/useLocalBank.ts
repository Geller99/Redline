import { useRef, useState } from "react";
import {
  STARTING_CREDITS,
  applyWear,
  enterSeries as payEntry,
  isSeriesOver,
  raceWear,
  recordRace,
  refundIfBroke,
  repair as repairPart,
  type Garage,
  type Part,
  type Series,
  type SeriesFormat,
  type Wear,
} from "@redline/shared";
import type { Bank, Settlement } from "./bank";

const STORAGE_KEY = "redline-offline-v1";

// Everything the offline wallet remembers between visits.
type Saved = {
  readonly credits: number;
  readonly garage: Garage;
  readonly series: Series | null;
};

const FRESH: Saved = { credits: STARTING_CREDITS, garage: {}, series: null };

const isRunning = (series: Series | null): boolean => series !== null && !isSeriesOver(series);

// Storage is outside our control (old versions, hand edits), so check its shape before trusting it.
const isSaved = (data: unknown): data is Saved => {
  if (typeof data !== "object" || data === null) return false;
  const d = data as Record<string, unknown>;
  return (
    typeof d.credits === "number" && Number.isFinite(d.credits) && d.credits >= 0 &&
    typeof d.garage === "object" && d.garage !== null &&
    (d.series === null || typeof d.series === "object")
  );
};

const load = (): Saved => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const data: unknown = raw ? JSON.parse(raw) : null;
    if (!isSaved(data)) return FRESH;
    return isRunning(data.series) ? data : { ...data, credits: refundIfBroke(data.credits) };
  } catch {
    return FRESH;
  }
};

export const useLocalBank = (): Bank => {
  const [saved, setSaved] = useState<Saved>(load);
  // The latest state, readable right away. Two calls in a row must see each other's changes,
  // even before React re-renders.
  const latest = useRef(saved);

  const commit = (next: Saved): void => {
    latest.current = next;
    setSaved(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Private mode or full storage: keep playing, just without saving.
    }
  };

  const enterSeries = async (format: SeriesFormat, entry: number, rivalCarId: string): Promise<boolean> => {
    const now = latest.current;
    const entered = payEntry(now.credits, format, entry, rivalCarId);
    if (!entered) return false;
    commit({ ...now, credits: entered.credits, series: entered.series });
    return true;
  };

  const settleRace = async (carId: string, won: boolean, wear: Wear, finishM: number): Promise<Settlement> => {
    const now = latest.current;
    const garage = applyWear(now.garage, carId, raceWear(wear, finishM));
    let credits = now.credits;
    let series = now.series;
    let payout = 0;
    if (series && isRunning(series)) {
      const recorded = recordRace(credits, series, won);
      credits = recorded.credits;
      series = recorded.series;
      payout = recorded.payout;
    }
    const refunded = !isRunning(series) && refundIfBroke(credits) !== credits;
    if (refunded) credits = refundIfBroke(credits);
    commit({ credits, garage, series });
    return { payout, series, refunded };
  };

  const addWear = async (carId: string, wear: Wear, finishM: number): Promise<void> => {
    const now = latest.current;
    commit({ ...now, garage: applyWear(now.garage, carId, raceWear(wear, finishM)) });
  };

  const repair = async (carId: string, part: Part): Promise<boolean> => {
    const now = latest.current;
    const repaired = repairPart(now.credits, now.garage, carId, part);
    if (!repaired) return false;
    commit({ ...now, credits: repaired.credits, garage: repaired.garage });
    return true;
  };

  return {
    source: "local",
    credits: saved.credits,
    garage: saved.garage,
    series: saved.series,
    enterSeries,
    settleRace,
    addWear,
    repair,
  };
};