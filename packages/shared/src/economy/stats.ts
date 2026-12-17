import type { Difficulty } from "../sim/difficulty";

// Lifetime win rate per difficulty, practice included. Stored now so the AI can be tuned later.
// Unlike form, nothing is priced from this, so practice races can count without being gamed.
export type DifficultyStats = { readonly races: number; readonly wins: number };

// Partial: difficulties you've never raced aren't there yet.
export type Stats = Partial<Record<Difficulty, DifficultyStats>>;

const NONE: DifficultyStats = { races: 0, wins: 0 };

export const recordStats = (stats: Stats, difficulty: Difficulty, won: boolean): Stats => {
  const now = stats[difficulty] ?? NONE;
  return { ...stats, [difficulty]: { races: now.races + 1, wins: now.wins + (won ? 1 : 0) } };
};