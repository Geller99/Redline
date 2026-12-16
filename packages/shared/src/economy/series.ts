import type { Difficulty } from "../sim/difficulty";

export const STARTING_CREDITS = 1000;
export const REFUND_CREDITS = 500;
export const ENTRY_FEES = [25, 50, 100, 250] as const;

export type Format = "practice" | "bestOf1" | "bestOf3";
export type SeriesFormat = Exclude<Format, "practice">;

const WINS_NEEDED: Record<SeriesFormat, number> = { bestOf1: 1, bestOf3: 2 };

// What winning a series against the AI pays, as a multiple of the entry. Easy AI barely pays;
// beating hard AI is where the money is. Break-even win rate is 1 / rate: Street needs 84%.
export const PAYOUT_RATES: Record<Difficulty, number> = {
  street: 1.2,
  sport: 1.5,
  elite: 1.9,
  underground: 2.5,
};

export const payoutFor = (entry: number, difficulty: Difficulty): number =>
  Math.round(entry * PAYOUT_RATES[difficulty]);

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

// Pays the entry and locks in the payout. Null when you can't afford it.
export const enterSeries = (
  credits: number, format: SeriesFormat, entry: number, difficulty: Difficulty, rivalCarId: string,
): Entered | null => {
  if (entry > credits) return null;
  const payout = payoutFor(entry, difficulty);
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