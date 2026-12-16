import { useRef, useState } from "react";
import {
  STARTING_CREDITS,
  applyWear,
  dailyReward,
  enterSeries as payEntry,
  isSeriesOver,
  raceWear,
  recordRace,
  refundIfBroke,
  repair as runService,
  type Difficulty,
  type Garage,
  type Series,
  type SeriesFormat,
  type Service,
  type Wear,
} from "@redline/shared";
import type { Bank, Settlement } from "../game/bank/bank";

// Bump the version only when old saves can't be read anymore (v2: series gained a payout).
// A new field that has a sensible default doesn't need a bump: see OlderSave below.
const STORAGE_KEY = "redline-offline-v2";

// Everything the offline wallet remembers between visits.
type Saved = {
  readonly credits: number;
  readonly garage: Garage;
  readonly series: Series | null;
  readonly dailyDay: string | null;
};

// Saves from before the daily existed have no dailyDay. Same version: we read them with a default.
type OlderSave = Omit<Saved, "dailyDay"> & { readonly dailyDay?: unknown };

const FRESH: Saved = { credits: STARTING_CREDITS, garage: {}, series: null, dailyDay: null };

const isRunning = (series: Series | null): boolean => series !== null && !isSeriesOver(series);

// Storage is outside our control (old versions, hand edits), so check its shape before trusting it.
const isSaved = (data: unknown): data is OlderSave => {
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
    const saved: Saved = { ...data, dailyDay: typeof data.dailyDay === "string" ? data.dailyDay : null };
    return isRunning(saved.series) ? saved : { ...saved, credits: refundIfBroke(saved.credits) };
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

  const enterSeries = async (
    format: SeriesFormat, entry: number, difficulty: Difficulty, rivalCarId: string,
  ): Promise<boolean> => {
    const now = latest.current;
    const entered = payEntry(now.credits, format, entry, difficulty, rivalCarId);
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
      payout = recorded.paid;
    }
    const refunded = !isRunning(series) && refundIfBroke(credits) !== credits;
    if (refunded) credits = refundIfBroke(credits);
    commit({ ...now, credits, garage, series });
    return { payout, series, refunded };
  };

  const addWear = async (carId: string, wear: Wear, finishM: number): Promise<void> => {
    const now = latest.current;
    commit({ ...now, garage: applyWear(now.garage, carId, raceWear(wear, finishM)) });
  };

  const repair = async (carId: string, service: Service): Promise<boolean> => {
    const now = latest.current;
    const repaired = runService(now.credits, now.garage, carId, service);
    if (!repaired) return false;
    commit({ ...now, credits: repaired.credits, garage: repaired.garage });
    return true;
  };

  // Like V19: forfeiting ends the series with nothing back. The broke refund still applies.
  const forfeitSeries = async (): Promise<void> => {
    const now = latest.current;
    commit({ ...now, series: null, credits: refundIfBroke(now.credits) });
  };

  // Once per UTC day. Daily races cost nothing and cause no wear, so this only pays.
  const claimDaily = async (day: string, accuracy: number, won: boolean): Promise<number> => {
    const now = latest.current;
    if (now.dailyDay === day) return 0;
    const reward = dailyReward(accuracy, won);
    commit({ ...now, credits: now.credits + reward, dailyDay: day });
    return reward;
  };

  return {
    source: "local",
    credits: saved.credits,
    garage: saved.garage,
    series: saved.series,
    dailyDay: saved.dailyDay,
    enterSeries,
    settleRace,
    addWear,
    repair,
    forfeitSeries,
    claimDaily,
  };
};