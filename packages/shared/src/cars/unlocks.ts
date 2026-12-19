import { RANKS, type Rank } from "../ranks/ranks";
import { roster } from "./roster";
import type { CarProfile } from "./types";

// Kami cars open with rank, and stay open: what counts is the best rank you've ever reached (your peak),
// so a bad week never takes a car away. Every other car is open to everyone.

const rankIndex = (rank: Rank): number => RANKS.indexOf(rank);

// The higher of two ranks.
export const higherRank = (a: Rank, b: Rank): Rank => (rankIndex(a) >= rankIndex(b) ? a : b);

// The rank a car needs, or null when it needs none.
export const unlockRankOf = (carId: string): Rank | null => roster.find((c) => c.id === carId)?.unlock ?? null;

// Whether a driver whose best rank ever is `peak` may drive this car.
export const canDrive = (car: CarProfile, peak: Rank): boolean =>
  car.unlock === undefined || rankIndex(peak) >= rankIndex(car.unlock);

export const canDriveId = (carId: string, peak: Rank): boolean => {
  const car = roster.find((c) => c.id === carId);
  return car !== undefined && canDrive(car, peak);
};
