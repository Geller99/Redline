import type { Difficulty } from "../sim/difficulty";
import { offerFor, type Form } from "./form";

export const STARTING_CREDITS = 1000;
export const REFUND_CREDITS = 500;
export const ENTRY_FEES = [25, 50, 100, 250] as const;

export type Format = "practice" | "bestOf1" | "bestOf3";
export type SeriesFormat = Exclude<Format, "practice">;

const WINS_NEEDED: Record<SeriesFormat, number> = { bestOf1: 1, bestOf3: 2 };

// A paid series against one AI rival. The payout is fixed when you enter, so the odds can't change mid-series.
export type Series = {
  readonly format: SeriesFormat;
  readonly entry: number;
  readonly payout: number;
  readonly rivalCarId: string;
  readonly wins: number;
  readonly losses: number;
};

export const isSeriesOver = (series: Series): boolean => {
  const needed = WINS_NEEDED[series.format];
  return series.wins >= needed || series.losses >= needed;
};

export const wonSeries = (series: Series): boolean => isSeriesOver(series) && series.wins > series.losses;

export type Entered = {
  readonly credits: number;
  readonly series: Series;
};

// Pays the entry and locks in the payout your form earns right now. Null when you can't afford it.
export const enterSeries = (
  credits: number, format: SeriesFormat, entry: number, difficulty: Difficulty, rivalCarId: string, form: Form,
): Entered | null => {
  if (entry > credits) return null;
  const payout = offerFor(form, entry, difficulty, format);
  return { credits: credits - entry, series: { format, entry, payout, rivalCarId, wins: 0, losses: 0 } };
};

export type Recorded = {
  readonly credits: number;
  readonly series: Series;
  readonly paid: number; // what this race paid out: the series payout, or 0
};

export const recordRace = (credits: number, series: Series, won: boolean): Recorded => {
  const next = won ? { ...series, wins: series.wins + 1 } : { ...series, losses: series.losses + 1 };
  const paid = wonSeries(next) ? series.payout : 0;
  return { credits: credits + paid, series: next, paid };
};

// Can't afford the cheapest entry: the club spots you a fresh stake. Cash is earned, never bought.
export const refundIfBroke = (credits: number): number =>
  credits < Math.min(...ENTRY_FEES) ? REFUND_CREDITS : credits;