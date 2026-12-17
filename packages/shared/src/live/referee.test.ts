import { describe, expect, it } from "vitest";
import { IDLE_RPM } from "../sim/carState";
import { roster } from "../cars/roster";
import type { InputLog } from "../sim/inputs";
import { LATE_TAP_S, acceptTap, judge, liveSetup, raceTimeAt } from "./referee";

const SETTINGS = { finishM: 402.336, difficulty: "sport", tier: "sport", stake: 100 } as const;
const fresh = { engineHealth: 100, tireHealth: 100 };
const racers = [{ carId: "mustang-gt", condition: fresh }, { carId: "mustang-gt", condition: fresh }];

// A clean launch (57% of redline for this RWD car, timed off the 2.8 s rev ramp) and five shifts.
const car = roster.find((c) => c.id === "mustang-gt")!;
const launchT = ((0.57 * car.redlineRpm - IDLE_RPM) / (car.revLimiterRpm - IDLE_RPM)) * 2.8 - 3;
const driving: InputLog = [{ t: launchT, type: "launch" }, ...[1.6, 3.0, 4.4, 5.8, 7.2].map((t) => ({ t, type: "shift" as const }))];

describe("referee", () => {
  it("race time is 0 at the green, −3 when the countdown starts", () => {
    expect(raceTimeAt(10_000, 10_000)).toBe(-3);
    expect(raceTimeAt(10_000, 13_000)).toBe(0);
  });

  it("taps count when made, unless too late or from the future", () => {
    expect(acceptTap({ t: 2.0, type: "shift" }, 2.3)).toEqual({ t: 2.0, type: "shift" }); // 0.3 s late: fine
    expect(acceptTap({ t: 2.0, type: "shift" }, 2.0 + LATE_TAP_S + 0.1)).toEqual({ t: 2.6, type: "shift" }); // too late: counts now
    expect(acceptTap({ t: 5, type: "shift" }, 2)).toEqual({ t: 2, type: "shift" }); // from the future: counts now
    expect(acceptTap({ t: -0.2, type: "launch" }, 0.5)).toBeNull(); // a launch that lands after the green is dropped
  });

  it("waits until it's decided, then names the winner with a margin in meters", () => {
    const setup = liveSetup("x", SETTINGS, racers, [driving, []]); // seat 1 never shifts
    expect(judge(setup, 3)).toBeNull(); // nobody's home yet
    const outcome = judge(setup, 40)!;
    expect(outcome.winner).toBe(0);
    expect(outcome.timesS[0]).not.toBeNull();
    expect(outcome.marginM).toBeGreaterThan(50); // stuck in first gear: far behind
    expect(outcome.wear[0]!.engine).toBeGreaterThan(0); // the per-race toll at least
  });

  it("same taps, same verdict: the sim is deterministic", () => {
    const a = judge(liveSetup("x", SETTINGS, racers, [driving, driving]), 40);
    const b = judge(liveSetup("x", SETTINGS, racers, [driving, driving]), 40);
    expect(a).toEqual(b);
  });
});