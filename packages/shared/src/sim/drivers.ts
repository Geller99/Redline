import type { CarProfile } from "../cars/types";
import { LAUNCH_BAND, LAUNCH_TARGET, type Driver } from "./actions";
import { DIFFICULTIES, type Difficulty } from "./difficulty";
import { buildGearing } from "./gearing";

export type Condition = {
  readonly engineHealth: number; // 0–100
  readonly tireHealth: number; // 0–100
};

export const FRESH_CONDITION: Condition = { engineHealth: 100, tireHealth: 100 };

export const createHumanDriver = (
  car: CarProfile,
  difficulty: Difficulty,
  condition: Condition = FRESH_CONDITION,
): Driver => ({
  car,
  gearing: buildGearing(car),
  skillScale: DIFFICULTIES[difficulty].skillScale,
  tracksWear: true,
  ...condition,
});

// Where a launch lock counts as perfect, as fractions of redline.
export type LaunchWindow = {
  readonly lo: number;
  readonly hi: number;
};

export const launchWindow = (driver: Driver): LaunchWindow => {
  const target = LAUNCH_TARGET[driver.car.drivetrain];
  const band = LAUNCH_BAND[driver.car.drivetrain] * driver.skillScale;
  return { lo: target - band, hi: target + band };
};