import { describe, expect, it } from "vitest";
import { roster } from "../cars/roster";
import type { CarProfile } from "../cars/types";
import { IDLE_RPM } from "./carState";
import { TIER_RATE, buildGearing, gearAt, rpmAtSpeed } from "./gearing";

const carById = (id: string): CarProfile => {
  const car = roster.find((c) => c.id === id);
  if (!car) throw new Error(`No car ${id}`);
  return car;
};

describe("buildGearing", () => {
  it("a 6-speed sport car matches V19 exactly", () => {
    const gearing = buildGearing(carById("mustang-gt"));
    expect(gearing.gears.map((g) => g.topSpeedMps)).toEqual([15, 25, 36, 50, 65, 83]);
    expect(gearing.gears.map((g) => g.accel)).toEqual([26, 22, 18, 14, 11, 9]);
  });

  it("builds one gear per gearCount and one window per shift", () => {
    for (const car of roster) {
      const gearing = buildGearing(car);
      expect(gearing.gears).toHaveLength(car.transmission.gearCount);
      expect(gearing.shiftWindowsRpm).toHaveLength(car.transmission.gearCount - 1);
    }
  });

  it("every gearbox spans the same speed range, scaled by tier", () => {
    const car = carById("lexus-lc-500"); // 10-speed
    const gears = buildGearing(car).gears;
    const rate = TIER_RATE[car.tier];
    expect(gears[0]?.topSpeedMps).toBeCloseTo(15 * rate);
    expect(gears.at(-1)?.topSpeedMps).toBeCloseTo(83 * rate);
  });

  it("top speed rises with every gear", () => {
    for (const car of roster) {
      const speeds = buildGearing(car).gears.map((g) => g.topSpeedMps);
      speeds.slice(1).forEach((speed, i) => expect(speed).toBeGreaterThan(speeds[i]!));
    }
  });
});

describe("rpmAtSpeed", () => {
  const car = carById("mustang-gt");
  const gearing = buildGearing(car);

  it("idles at zero speed", () => {
    expect(rpmAtSpeed(car, gearing, 1, 0)).toBe(IDLE_RPM);
  });

  it("hits the limiter at a gear's top speed", () => {
    expect(rpmAtSpeed(car, gearing, 1, gearAt(gearing, 1).topSpeedMps)).toBeCloseTo(car.revLimiterRpm);
  });

  it("tops out just under redline in top gear", () => {
    const top = gearing.gears.length;
    expect(rpmAtSpeed(car, gearing, top, gearAt(gearing, top).topSpeedMps)).toBeCloseTo(car.redlineRpm * 0.94);
  });
});