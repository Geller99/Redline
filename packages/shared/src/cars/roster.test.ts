import { describe, expect, it } from "vitest";
import { roster } from "./roster";

describe("roster", () => {
  it("has at least one car", () => {
    expect(roster.length).toBeGreaterThan(0);
  });

  it("every car id is unique", () => {
    const ids = roster.map((car) => car.id);
    const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
    expect(duplicates).toEqual([]);
  });
});

describe.each(roster)("$id", (car) => {
  it("rev limiter is above redline", () => {
    expect(car.revLimiterRpm).toBeGreaterThan(car.redlineRpm);
  });

  it("redline is between 4000 and 12000 rpm", () => {
    expect(car.redlineRpm).toBeGreaterThanOrEqual(4000);
    expect(car.redlineRpm).toBeLessThanOrEqual(12000);
  });

  it("sound timbre is between 0 and 1", () => {
    expect(car.soundTimbre).toBeGreaterThanOrEqual(0);
    expect(car.soundTimbre).toBeLessThanOrEqual(1);
  });

  it("gear count is a whole number from 4 to 10", () => {
    const { gearCount } = car.transmission;
    expect(Number.isInteger(gearCount)).toBe(true);
    expect(gearCount).toBeGreaterThanOrEqual(4);
    expect(gearCount).toBeLessThanOrEqual(10);
  });

  it("shift time is above 0 and at most 1 second", () => {
    expect(car.transmission.shiftTimeSeconds).toBeGreaterThan(0);
    expect(car.transmission.shiftTimeSeconds).toBeLessThanOrEqual(1);
  });

  it("color is a hex color", () => {
    expect(car.look.color).toMatch(/^#[0-9a-f]{6}$/i);
  });
});