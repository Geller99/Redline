import { describe, expect, it } from "vitest";
import { roster } from "../cars/roster";
import { dailyAccuracy, dailyMatchup, dailyReward, dayKey } from "./daily";

describe("daily challenge", () => {
  it("the day is the UTC date", () => {
    expect(dayKey(new Date("2026-12-16T23:30:00-06:00"))).toBe("2026-12-17");
  });

  it("everyone gets the same matchup on the same day", () => {
    expect(dailyMatchup("2026-12-16")).toEqual(dailyMatchup("2026-12-16"));
  });

  it("two elite cars, never the same one twice", () => {
    const { carId, rivalCarId } = dailyMatchup("2026-12-16");
    const tierOf = (id: string) => roster.find((c) => c.id === id)?.tier;
    expect(tierOf(carId)).toBe("elite");
    expect(tierOf(rivalCarId)).toBe("elite");
    expect(carId).not.toBe(rivalCarId);
  });

  it("the matchup changes from day to day", () => {
    const week = ["10", "11", "12", "13", "14", "15", "16"].map((d) => dailyMatchup(`2026-12-${d}`).carId);
    expect(new Set(week).size).toBeGreaterThan(1);
  });

  it("accuracy averages the shifts and the launch", () => {
    expect(dailyAccuracy([90, 100, 80], 90)).toBe(90);
    expect(dailyAccuracy([], 70)).toBe(70);
  });

  it("only a clean win pays the top prize", () => {
    expect(dailyReward(92, true)).toBe(150);
    expect(dailyReward(92, false)).toBe(100);
    expect(dailyReward(60, true)).toBe(50);
    expect(dailyReward(30, true)).toBe(20);
  });
});