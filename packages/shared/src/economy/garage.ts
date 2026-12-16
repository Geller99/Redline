import { FRESH_CONDITION, type Condition } from "../sim/drivers";

export type Part = "engine" | "tires";

// Percent lost, per part.
export type Wear = {
  readonly engine: number;
  readonly tires: number;
};

// Every car you've driven, by id. A car you've never driven is fresh.
export type Garage = Readonly<Record<string, Condition>>;

const CREDITS_PER_PERCENT: Record<Part, number> = { engine: 2, tires: 1 };

export const conditionOf = (garage: Garage, carId: string): Condition => garage[carId] ?? FRESH_CONDITION;

const healthOf = (condition: Condition, part: Part): number =>
  part === "engine" ? condition.engineHealth : condition.tireHealth;

// Like V19: every race costs 1% engine, and tires by distance. Driving wear comes on top.
export const raceWear = (drivingWear: Wear, finishM: number): Wear => ({
  engine: 1 + drivingWear.engine,
  tires: (finishM < 300 ? 4 : finishM < 500 ? 6 : 9) + drivingWear.tires,
});

export const applyWear = (garage: Garage, carId: string, wear: Wear): Garage => {
  const now = conditionOf(garage, carId);
  return {
    ...garage,
    [carId]: {
      engineHealth: Math.max(0, now.engineHealth - wear.engine),
      tireHealth: Math.max(0, now.tireHealth - wear.tires),
    },
  };
};

// A dead engine or bald tires: no racing until repaired.
export const canRace = (condition: Condition): boolean => condition.engineHealth > 0 && condition.tireHealth > 0;

export const repairCost = (condition: Condition, part: Part): number =>
  Math.ceil(100 - healthOf(condition, part)) * CREDITS_PER_PERCENT[part];

export type Repaired = {
  readonly credits: number;
  readonly garage: Garage;
};

// Back to 100%. Null when there's nothing to fix or you can't afford it.
export const repair = (credits: number, garage: Garage, carId: string, part: Part): Repaired | null => {
  const now = conditionOf(garage, carId);
  const cost = repairCost(now, part);
  if (cost === 0 || cost > credits) return null;
  const fixed = part === "engine" ? { ...now, engineHealth: 100 } : { ...now, tireHealth: 100 };
  return { credits: credits - cost, garage: { ...garage, [carId]: fixed } };
};