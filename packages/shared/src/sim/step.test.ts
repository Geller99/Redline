import { describe, expect, it } from "vitest";
import { roster } from "../cars/roster";
import type { CarProfile } from "../cars/types";
import { resolveLaunch, type Driver } from "./actions";
import { COOL_HEAT, IDLE_RPM, createInitialState, type CarState } from "./carState";
import { buildGearing, gearAt, rpmAtSpeed } from "./gearing";
import { STEP_S, stepCar } from "./step";

const QUARTER_MILE_M = 402.336;

const carById = (id: string): CarProfile => {
  const car = roster.find((c) => c.id === id);
  if (!car) throw new Error(`No car ${id}`);
  return car;
};

const car = carById("mustang-gt");
const mustang: Driver = {
  car,
  gearing: buildGearing(car),
  skillScale: 1,
  tracksWear: true,
  engineHealth: 100,
  tireHealth: 100,
};
const at = (overrides: Partial<CarState>): CarState => ({ ...createInitialState(car), ...overrides });

// Runs the tick for a number of seconds, the way the race loop will.
const run = (start: CarState, driver: Driver, seconds: number): CarState => {
  let s = start;
  const steps = Math.round(seconds / STEP_S);
  for (let i = 1; i <= steps; i++) s = stepCar(s, driver, STEP_S, i * STEP_S, QUARTER_MILE_M);
  return s;
};

describe("stepCar", () => {
  it("accelerates off a perfect launch", () => {
    const launched = resolveLaunch(at({ launch: { locked: true, rpm: 0.57 * car.redlineRpm } }), mustang);
    const s = run(launched, mustang, 1);
    expect(s.speedMps).toBeGreaterThan(launched.speedMps);
    expect(s.distanceM).toBeGreaterThan(0);
  });

  it("never revs past the limiter or below idle", () => {
    const s = run(at({ speedMps: 1 }), mustang, 5);
    expect(s.rpm).toBeLessThanOrEqual(car.revLimiterRpm);
    expect(s.rpm).toBeGreaterThanOrEqual(IDLE_RPM);
  });

  it("holding first gear on the limiter heats and wears the engine", () => {
    const top = gearAt(mustang.gearing, 1).topSpeedMps;
    const s = run(at({ speedMps: top, rpm: car.revLimiterRpm }), mustang, 2);
    expect(s.heat).toBeGreaterThan(COOL_HEAT);
    expect(s.wear.engine).toBeGreaterThan(0);
  });

  it("a driver that doesn't track wear takes none", () => {
    const top = gearAt(mustang.gearing, 1).topSpeedMps;
    const s = run(at({ speedMps: top, rpm: car.revLimiterRpm }), { ...mustang, tracksWear: false }, 2);
    expect(s.wear).toEqual({ engine: 0, tires: 0 });
  });

  it("records a finish time inside the tick that crossed the line", () => {
    const speed = 30;
    const start = at({ distanceM: 400, speedMps: speed, gear: 4, rpm: rpmAtSpeed(car, mustang.gearing, 4, speed) });
    const s = run(start, mustang, 1);
    const expected = (QUARTER_MILE_M - 400) / speed; // about 0.078s
    expect(s.finishTimeS).toBeCloseTo(expected, 2);
  });

  it("keeps rolling after the finish without changing the time", () => {
    const finished = at({ distanceM: 410, speedMps: 30, finishTimeS: 9.5 });
    const next = stepCar(finished, mustang, STEP_S, 9.6, QUARTER_MILE_M);
    expect(next.finishTimeS).toBe(9.5);
    expect(next.distanceM).toBeGreaterThan(410);
  });

  it("never modifies the state it was given", () => {
    const before = at({ speedMps: 10 });
    stepCar(before, mustang, STEP_S, STEP_S, QUARTER_MILE_M);
    expect(before.speedMps).toBe(10);
    expect(before.distanceM).toBe(0);
  });
});