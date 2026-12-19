import { FRESH_CONDITION, type Condition } from "../sim/drivers";

export type Part = "engine" | "tires";

// Percent lost, per part.
export type Wear = {
  readonly engine: number;
  readonly tires: number;
};

// Every car you've driven, by id. A car you've never driven is fresh.
export type Garage = Readonly<Record<string, Condition>>;

export const conditionOf = (garage: Garage, carId: string): Condition => garage[carId] ?? FRESH_CONDITION;

const healthOf = (condition: Condition, part: Part): number =>
  part === "engine" ? condition.engineHealth : condition.tireHealth;

// The toll for just running a race. Tires are the consumable, engines last:
// a clean quarter-mile driver reaches 75% (where wear starts costing pace) after about
// 5 races on tires and 15 on the engine. Longer races wear more.
const baseWear = (finishM: number): Wear =>
  finishM < 300 ? { engine: 1.2, tires: 3.5 }
    : finishM < 500 ? { engine: 1.7, tires: 5 }
      : { engine: 2.5, tires: 7.5 };

// Base toll plus driving wear: wheelspin, NOS, bouncing off the limiter.
export const raceWear = (drivingWear: Wear, finishM: number): Wear => {
  const base = baseWear(finishM);
  return { engine: base.engine + drivingWear.engine, tires: base.tires + drivingWear.tires };
};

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

// What the shop does. Rebuild and new tires bring a part back to 100%.
// Patch buys back 25% of engine. Used tires get you to 70% for 5 CR, and the shop
// only offers them when you can't afford new ones.
export type Service = "rebuild" | "patch" | "newTires" | "usedTires";

export type Quote = {
  readonly service: Service;
  readonly cost: number;
  readonly healthAfter: number;
};

const CREDITS_PER_PERCENT: Record<Part, number> = { engine: 2, tires: 0.5 };
const PATCH_PERCENT = 25;
const USED_TIRES = { health: 70, cost: 5 };

const partOf = (service: Service): Part => (service === "rebuild" || service === "patch" ? "engine" : "tires");

const priced = (service: Service, percent: number, health: number): Quote => ({
  service,
  cost: Math.ceil(percent * CREDITS_PER_PERCENT[partOf(service)]),
  healthAfter: health + percent,
});

// Every job the shop offers for this part right now. Empty when there's nothing to fix.
export const quotes = (credits: number, condition: Condition, part: Part): readonly Quote[] => {
  const health = healthOf(condition, part);
  const missing = 100 - health;
  if (missing <= 0) return [];

  if (part === "engine") {
    const rebuild = priced("rebuild", missing, health);
    return missing > PATCH_PERCENT ? [rebuild, priced("patch", PATCH_PERCENT, health)] : [rebuild];
  }

  const newTires = priced("newTires", missing, health);
  const usedTires: Quote = { service: "usedTires", cost: USED_TIRES.cost, healthAfter: USED_TIRES.health };
  const broke = credits < newTires.cost;
  return broke && health < USED_TIRES.health ? [newTires, usedTires] : [newTires];
};

export type Repaired = {
  readonly credits: number;
  readonly garage: Garage;
};

// Re-quotes instead of trusting a price from the UI, so the v2 server can run this as is.
// Null when the shop doesn't offer that job right now or you can't afford it.
export const repair = (credits: number, garage: Garage, carId: string, service: Service): Repaired | null => {
  const now = conditionOf(garage, carId);
  const quote = quotes(credits, now, partOf(service)).find((q) => q.service === service);
  if (!quote || quote.cost > credits) return null;
  const fixed = partOf(service) === "engine"
    ? { ...now, engineHealth: quote.healthAfter }
    : { ...now, tireHealth: quote.healthAfter };
  return { credits: credits - quote.cost, garage: { ...garage, [carId]: fixed } };
};

// FIX BOTH is always a deal: both parts in one go cost 20% less than the two jobs apart.
export const FIX_BOTH_DISCOUNT = 0.2;
export const bothPrice = (total: number): number => Math.floor(total * (1 - FIX_BOTH_DISCOUNT));

// One or two jobs on one car, as one bill: each job priced by the shop's own rules (as offered at this
// balance), and two jobs (engine and tires) at the FIX BOTH price. Null when a job isn't offered or the bill
// is more than you have. The server runs exactly this, so the price on the button is the price you pay.
export const repairAll = (credits: number, garage: Garage, carId: string, services: readonly Service[]): Repaired | null => {
  let next = garage;
  let total = 0;
  for (const service of services) {
    const now = conditionOf(next, carId);
    const quote = quotes(credits, now, partOf(service)).find((q) => q.service === service);
    if (!quote) return null;
    total += quote.cost;
    const fixed = partOf(service) === "engine" ? { ...now, engineHealth: quote.healthAfter } : { ...now, tireHealth: quote.healthAfter };
    next = { ...next, [carId]: fixed };
  }
  const bill = services.length === 2 ? bothPrice(total) : total;
  return bill <= credits ? { credits: credits - bill, garage: next } : null;
};
