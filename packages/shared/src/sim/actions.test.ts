import { describe, expect, it } from "vitest";
import { roster } from "../cars/roster";
import type { CarProfile } from "../cars/types";
import {
  NOS_DURATION_S, activateNos, downshift, launchRpmAt, resolveLaunch, shiftUp, type Driver,
} from "./actions";
import { IDLE_RPM, createInitialState, type CarState } from "./carState";
import { buildGearing } from "./gearing";

const carById = (id: string): CarProfile => {
  const car = roster.find((c) => c.id === id);
  if (!car) throw new Error(`No car ${id}`);
  return car;
};

const makeDriver = (id: string): Driver => {
  const car = carById(id);
  return {
    car,
    gearing: buildGearing(car),
    skillScale: 1,
    tracksWear: true,
    engineHealth: 100,
    tireHealth: 100,
  };
};

const mustang = makeDriver("mustang-gt"); // RWD, 6-speed manual
const redline = mustang.car.redlineRpm;
const at = (overrides: Partial<CarState>): CarState => ({ ...createInitialState(mustang.car), ...overrides });

describe("launch", () => {
  it("revs from idle to the limiter during the countdown", () => {
    expect(launchRpmAt(mustang.car, -3)).toBe(IDLE_RPM);
    expect(launchRpmAt(mustang.car, -0.1)).toBe(mustang.car.revLimiterRpm);
  });

  it("a lock right on target is a perfect launch", () => {
    const s = resolveLaunch(at({ launch: { locked: true, rpm: 0.57 * redline } }), mustang);
    expect(s.launchResult).toEqual({ quality: "perfect", score: 100 });
    expect(s.speedMps).toBe(1.3);
  });

  it("never locking bogs the launch", () => {
    const s = resolveLaunch(at({}), mustang);
    expect(s.launchResult?.quality).toBe("bogged");
    expect(s.bogS).toBeGreaterThan(0);
  });

  it("locking at the limiter spins the tires", () => {
    const s = resolveLaunch(at({ launch: { locked: true, rpm: mustang.car.revLimiterRpm } }), mustang);
    expect(s.launchResult?.quality).toBe("wheelspin");
    expect(s.wheelspin.leftS).toBeGreaterThan(0);
  });
});

describe("shiftUp", () => {
  it("a shift just under redline is pinpoint and moves up a gear", () => {
    const s = shiftUp(at({ rpm: redline - 1 }), mustang, 1);
    expect(s.gear).toBe(2);
    expect(s.shifts[0]?.quality).toBe("pinpoint");
  });

  it("an early shift scores low and opens a downshift window", () => {
    const s = shiftUp(at({ rpm: redline * 0.6 }), mustang, 1);
    expect(s.shifts[0]?.quality).toBe("early");
    expect(s.downshiftUntilS).toBeGreaterThan(1);
  });

  it("a shift past redline is late and wears the engine", () => {
    const s = shiftUp(at({ rpm: redline + 100 }), mustang, 1);
    expect(s.shifts[0]?.quality).toBe("late");
    expect(s.wear.engine).toBeGreaterThan(0);
  });

  it("does nothing in top gear", () => {
    const before = at({ gear: mustang.gearing.gears.length });
    expect(shiftUp(before, mustang, 1)).toBe(before);
  });

  it("never modifies the state it was given", () => {
    const before = at({ rpm: redline - 1 });
    shiftUp(before, mustang, 1);
    expect(before.gear).toBe(1);
    expect(before.shifts).toEqual([]);
  });
});

describe("downshift", () => {
  it("recovers an early shift inside the window", () => {
    const early = shiftUp(at({ rpm: redline * 0.6 }), mustang, 1);
    expect(downshift(early, mustang, 1.5).gear).toBe(1);
  });

  it("is refused once the window has passed", () => {
    const early = shiftUp(at({ rpm: redline * 0.6 }), mustang, 1);
    expect(downshift(early, mustang, 3).gear).toBe(2);
  });
});

describe("activateNos", () => {
  it("is refused in first gear", () => {
    const before = at({ gear: 1 });
    expect(activateNos(before, mustang)).toBe(before);
  });

  it("fires once from 2nd gear up", () => {
    const s = activateNos(at({ gear: 3 }), mustang);
    expect(s.nos).toEqual({ leftS: NOS_DURATION_S, used: true });
    expect(activateNos(s, mustang)).toBe(s);
  });
});