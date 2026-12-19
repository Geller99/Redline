import type { Difficulty } from "../sim/difficulty";
import type { SeriesFormat } from "./series";

// Form-based odds against the AI: what a series pays depends on how you've been doing at that
// difficulty. Win a lot and your odds shorten, so the way to earn more is a harder difficulty.
// Pure functions: the offline bank uses them now, and the v2 server will use the same ones.

// The most each difficulty ever pays: a fresh player's odds. Form only ever shortens them.
export const MAX_PAYOUT_RATES: Record<Difficulty, number> = {
  street: 1.2,
  sport: 1.5,
  elite: 1.9,
  underground: 2.5,
  legend: 2.5, // never offered to players; here so every level has a rate
};
export const MIN_PAYOUT_RATE = 1.1; // the floor: even a dominant win pays something
export const FORM_WINDOW = 20; // paid races remembered per difficulty

const EDGE = 0.05; // odds are priced so your current form earns about +5% per series
const PRIOR_RACES = 4; // a new player counts as 4 full races of neutral form (see neutralChance)
const FULL_WEIGHT_ENTRY = 250; // a 250 CR race counts fully, a 25 CR race a tenth: throwing cheap races barely helps

// One paid race: what was staked and whether you won.
export type FormResult = { readonly entry: number; readonly won: boolean };

// Partial: a difficulty you've never raced for money simply isn't there yet (old saves have none).
export type Form = Partial<Record<Difficulty, readonly FormResult[]>>;

// Adds a paid race and keeps only the last FORM_WINDOW for that difficulty.
export const recordForm = (form: Form, difficulty: Difficulty, entry: number, won: boolean): Form => ({
  ...form,
  [difficulty]: [...(form[difficulty] ?? []), { entry, won }].slice(-FORM_WINDOW),
});

// Best of 3 needs 2 wins: win–win, or any order of 2 wins and 1 loss. That's p² × (3 − 2p).
const seriesWinChance = (p: number, format: SeriesFormat): number =>
  format === "bestOf1" ? p : p * p * (3 - 2 * p);

// A fresh player's starting chance: low enough that BOTH formats price at the ceiling.
// Best of 1 hits the ceiling at `target`. Best of 3 hits it at the p where p²(3 − 2p) = target,
// found by bisection (halve the range 30 times, keeping the half that holds the answer).
// The smaller of the two puts a new player at the ceiling in either format.
const neutralChance = (difficulty: Difficulty): number => {
  const target = (1 + EDGE) / MAX_PAYOUT_RATES[difficulty]; // the series chance that prices at the ceiling
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (seriesWinChance(mid, "bestOf3") < target) lo = mid;
    else hi = mid;
  }
  return Math.min(target, lo);
};

// Your chance of winning one race at this difficulty, judged from your recent paid races.
// Starts from the neutral chance, then each race pulls it toward your real results,
// weighted by what you staked.
export const raceWinChance = (form: Form, difficulty: Difficulty): number => {
  const start = { weight: PRIOR_RACES, wins: PRIOR_RACES * neutralChance(difficulty) };
  const { weight, wins } = (form[difficulty] ?? []).reduce((acc, { entry, won }) => {
    const w = entry / FULL_WEIGHT_ENTRY;
    return { weight: acc.weight + w, wins: acc.wins + (won ? w : 0) };
  }, start);
  return wins / weight;
};

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

// The rate you're offered: priced for about +5% on your current form, between the floor and the ceiling.
export const formRate = (form: Form, difficulty: Difficulty, format: SeriesFormat): number => {
  const chance = seriesWinChance(raceWinChance(form, difficulty), format);
  return clamp((1 + EDGE) / chance, MIN_PAYOUT_RATE, MAX_PAYOUT_RATES[difficulty]);
};

// What winning this series would pay back in total (your entry included), in whole credits.
export const offerFor = (form: Form, entry: number, difficulty: Difficulty, format: SeriesFormat): number =>
  Math.round(entry * formRate(form, difficulty, format));