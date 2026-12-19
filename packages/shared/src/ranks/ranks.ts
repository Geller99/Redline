// Ranks: worked out from your last 20 live races. The server is the only one that runs this for real;
// the browser uses the same function to draw the rank bar. Offline races never reach it.

export const RANKS = ["ROOKIE", "HOTSHOT", "KINGPIN", "OUTLAW", "WANTED"] as const; // lowest → highest
export type Rank = (typeof RANKS)[number];

export const RANK_COLORS: Readonly<Record<Rank, string>> = {
  ROOKIE: "#c98a4f", // bronze
  HOTSHOT: "#c9d2de", // silver
  KINGPIN: "#f3c55a", // gold
  OUTLAW: "#b07cff", // purple
  WANTED: "#ff4d5e", // red
};

export const RANK_WINDOW = 20; // only the last 20 live races count
export const RANK_MIN_RACES = 5; // below this you're a ROOKIE while you get placed

// Points per race. A loss to a crew driver moves the bar half as far.
const WIN_POINTS = 1;
const LOSS_POINTS = -1;
const CREW_LOSS_POINTS = -0.5;

// Each rank starts at its floor and runs up to the next rank's floor. Score range is -20 … +20.
// Integer scores: ROOKIE ≤ -5 · HOTSHOT -4…+2 · KINGPIN +3…+9 · OUTLAW +10…+15 · WANTED ≥ +16
// (over a full 20: 15 wins for OUTLAW, 18 for WANTED).
// A half-point score that hasn't reached a floor stays below it (2.5 is still HOTSHOT).
const SCORE_MIN = RANK_WINDOW * LOSS_POINTS; // -20
const SCORE_MAX = RANK_WINDOW * WIN_POINTS; // +20
const RANK_FLOORS: Readonly<Record<Rank, number>> = {
  ROOKIE: SCORE_MIN,
  HOTSHOT: -4,
  KINGPIN: 3,
  OUTLAW: 10,
  WANTED: 16,
};

// And the races it takes: a hot streak can't jump you up. KINGPIN needs 8 counted races, OUTLAW 15,
// WANTED the full 20. With fewer, you top out at the highest rank your race count allows.
const RANK_RACES: Readonly<Record<Rank, number>> = { ROOKIE: 0, HOTSHOT: 0, KINGPIN: 8, OUTLAW: 15, WANTED: 20 };

// One finished live race, seen from your side. Beat My Run and crew races count too.
export type RankRace = {
  readonly won: boolean;
  readonly vsCrew: boolean; // the other car was a crew driver
};

export type RankStanding = {
  readonly rank: Rank;
  readonly score: number; // -20 … +20
  readonly bar: number; // 0 … 1, how far through this rank you are (what the glowing bar shows)
  readonly races: number; // how many races counted (at most 20)
};

const pointsFor = (race: RankRace): number => (race.won ? WIN_POINTS : race.vsCrew ? CREW_LOSS_POINTS : LOSS_POINTS);
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

export const rankIndex = (rank: Rank): number => RANKS.indexOf(rank);

// Races go in oldest first; only the newest 20 count.
export const rankStanding = (racesOldestFirst: readonly RankRace[]): RankStanding => {
  const counted = racesOldestFirst.slice(-RANK_WINDOW);
  const score = counted.reduce((sum, race) => sum + pointsFor(race), 0);

  // Still being placed: ROOKIE, and the bar fills one fifth per race until placement is done.
  if (counted.length < RANK_MIN_RACES) return { rank: "ROOKIE", score, bar: counted.length / RANK_MIN_RACES, races: counted.length };

  // The highest rank whose floor the score has reached. ROOKIE's floor is the lowest score possible, so one always matches.
  const rank = [...RANKS].reverse().find((r) => score >= RANK_FLOORS[r] && counted.length >= RANK_RACES[r]) ?? "ROOKIE";
  const next = RANKS[rankIndex(rank) + 1];
  const top = next ? RANK_FLOORS[next] : SCORE_MAX;
  const bar = clamp01((score - RANK_FLOORS[rank]) / (top - RANK_FLOORS[rank]));
  return { rank, score, bar, races: counted.length };
};

// Compares two ranks for the result screen: "up" shows old badge → new badge.
export const rankMove = (before: Rank, after: Rank): "up" | "down" | "same" => {
  const diff = rankIndex(after) - rankIndex(before);
  return diff > 0 ? "up" : diff < 0 ? "down" : "same";
};

// Ranks arrive over the network in profiles and results; check them like any other value.
export const parseRank = (v: unknown): Rank | null => RANKS.find((r) => r === v) ?? null;