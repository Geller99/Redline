import { describe, expect, it } from "vitest";
import { roster } from "../cars/roster";
import type { CarProfile } from "../cars/types";
import { aiLockLaunch, aiTick, createAiDriver, createAiPlan } from "./ai";
import { createInitialState, type CarState } from "./carState";
import type { Difficulty } from "./difficulty";
import { createRng } from "./rng";

const QUARTER_MILE_M = 402.336;

const carById = (id: string): CarProfile => {
  const car = roster.find((c) => c.id === id);
  if (!car) throw new Error(`No car ${id}`);
  return car;
};

const car = carById("mustang-gt");
const planFor = (seed: string, difficulty: Difficulty = "sport") =>
  createAiPlan(createRng(seed), createAiDriver(car, difficulty), difficulty, QUARTER_MILE_M);
const at = (overrides: Partial<CarState>): CarState => ({ ...createInitialState(car), ...overrides });

describe("createAiPlan", () => {
  it("same seed gives the same plan", () => {
    expect(planFor("race-1")).toEqual(planFor("race-1"));
  });

  it("different seeds give different plans", () => {
    expect(planFor("race-1")).not.toEqual(planFor("race-2"));
  });

  it("plans one shift target per shift", () => {
    expect(planFor("race-1").shiftAtRpm).toHaveLength(car.transmission.gearCount - 1);
  });

  it("harder difficulties shift closer to redline", () => {
    const averageMiss = (difficulty: Difficulty): number => {
      let total = 0;
      for (let i = 0; i < 200; i++) {
        const first = planFor(`seed-${i}`, difficulty).shiftAtRpm[0] ?? 0;
        total += Math.abs(first - car.redlineRpm);
      }
      return total / 200;
    };
    expect(averageMiss("underground")).toBeLessThan(averageMiss("street"));
  });
});

describe("AI behavior", () => {
  const driver = createAiDriver(car, "sport");
  const plan = planFor("race-1");
  const firstTarget = plan.shiftAtRpm[0] ?? 0;

  it("locks its launch at the planned ratio", () => {
    const s = aiLockLaunch(at({}), driver, plan);
    expect(s.launch.rpm).toBeCloseTo(plan.launchRatio * car.redlineRpm);
  });

  it("holds the gear below its target", () => {
    expect(aiTick(at({ rpm: firstTarget - 50 }), driver, plan, 1).gear).toBe(1);
  });

  it("shifts once RPM reaches its target", () => {
    expect(aiTick(at({ rpm: firstTarget }), driver, plan, 1).gear).toBe(2);
  });

  it("fires NOS in 3rd gear once past its NOS point", () => {
    const s = aiTick(at({ gear: 3, rpm: 4000, distanceM: plan.nosAtM + 1 }), driver, plan, 5);
    expect(s.nos.used).toBe(true);
  });
});