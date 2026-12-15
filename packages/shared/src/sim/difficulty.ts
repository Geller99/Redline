export type Difficulty = "street" | "sport" | "elite" | "underground";

export type DifficultyLevel = {
  readonly skillScale: number;                       // shrinks shift and launch windows
  readonly shiftErrorRpm: readonly [number, number]; // how early the AI shifts: min, max
  readonly lateChance: number;                       // chance it shifts past redline instead
};

export const DIFFICULTIES: Record<Difficulty, DifficultyLevel> = {
  street: { skillScale: 1, shiftErrorRpm: [160, 1250], lateChance: 0.16 },
  sport: { skillScale: 0.82, shiftErrorRpm: [90, 850], lateChance: 0.1 },
  elite: { skillScale: 0.68, shiftErrorRpm: [30, 500], lateChance: 0.055 },
  underground: { skillScale: 0.52, shiftErrorRpm: [8, 200], lateChance: 0.02 },
};