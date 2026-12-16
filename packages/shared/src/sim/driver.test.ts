import { describe, expect, it } from "vitest";
import { roster } from "../cars/roster";
import { resolveLaunch } from "./actions";
import { createInitialState } from "./carState";
import { DIFFICULTIES } from "./difficulty";
import { createHumanDriver, launchWindow } from "./drivers";

describe("createHumanDriver", () => {
  const car = roster[0]!;

  it("tracks wear and uses the difficulty's window size", () => {
    const driver = createHumanDriver(car, "elite");
    expect(driver.tracksWear).toBe(true);
    expect(driver.skillScale).toBe(DIFFICULTIES.elite.skillScale);
  });

  it("starts fresh unless given a condition", () => {
    expect(createHumanDriver(car, "sport").engineHealth).toBe(100);
    expect(createHumanDriver(car, "sport", { engineHealth: 60, tireHealth: 40 }).tireHealth).toBe(40);
  });
});

describe("launchWindow", () => {
  it("a lock anywhere inside the window is a perfect launch, for every car", () => {
    for (const car of roster) {
      const driver = createHumanDriver(car, "underground");
      const { lo, hi } = launchWindow(driver);
      for (const ratio of [lo + 0.001, (lo + hi) / 2, hi - 0.001]) {
        const locked = { ...createInitialState(car), launch: { locked: true, rpm: ratio * car.redlineRpm } };
        expect(resolveLaunch(locked, driver).launchResult?.quality).toBe("perfect");
      }
    }
  });

  it("harder difficulties have narrower windows", () => {
    const car = roster[0]!;
    const width = (w: { lo: number; hi: number }) => w.hi - w.lo;
    expect(width(launchWindow(createHumanDriver(car, "underground"))))
      .toBeLessThan(width(launchWindow(createHumanDriver(car, "street"))));
  });
});