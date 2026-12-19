import { describe, expect, it } from "vitest";
import { IDLE_RPM } from "../sim/carState";
import { roster } from "../cars/roster";
import type { InputLog } from "../sim/inputs";
import { DEFAULT_LAG_S, LAG_SAMPLES, LATE_TAP_S, acceptTap, addLagSample, judge, lagSeconds, liveSetup, raceTimeAt } from "./referee";

const SETTINGS = { finishM: 402.336, difficulty: "sport", tier: "sport", stake: 100, open: false } as const;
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

  it("a tap counts when made if it arrived within the measured lag", () => {
    expect(acceptTap({ t: 2.0, type: "shift" }, 2.08, 0.1)).toEqual({ t: 2.0, type: "shift" }); // 80 ms late, 100 ms lag: fine
  });

  it("a tap older than the lag is moved back by the lag only", () => {
    const tap = acceptTap({ t: 2.0, type: "shift" }, 2.3, 0.1)!; // claims 300 ms ago, the phone's lag is 100 ms
    expect(tap.t).toBeCloseTo(2.2);
  });

  it("never moves a tap back more than LATE_TAP_S, whatever the lag", () => {
    const tap = acceptTap({ t: 1.0, type: "shift" }, 3.0, 2)!;
    expect(tap.t).toBeCloseTo(3.0 - LATE_TAP_S);
  });

  it("a tap from the future counts now; a launch after the green is dropped", () => {
    expect(acceptTap({ t: 5, type: "shift" }, 2, 0.1)).toEqual({ t: 2, type: "shift" });
    expect(acceptTap({ t: -0.2, type: "launch" }, 0.5, 0.1)).toBeNull();
  });

  it("lag is half the middle round trip of the last 5, capped", () => {
    expect(lagSeconds([])).toBe(DEFAULT_LAG_S); // nothing measured yet
    expect(lagSeconds([80, 120, 900])).toBeCloseTo(0.06); // the 900 ms spike doesn't count
    expect(lagSeconds([5000])).toBe(LATE_TAP_S);
  });

  it("keeps the last 5 echoes and ignores ones that can't be real", () => {
    let samples: readonly number[] = [];
    for (let i = 1; i <= 7; i++) samples = addLagSample(samples, 1000, 1000 + i * 10)!;
    expect(samples).toEqual([30, 40, 50, 60, 70]);
    expect(samples.length).toBe(LAG_SAMPLES);
    expect(addLagSample([], 2000, 1000)).toBeNull(); // from the future
    expect(addLagSample([], 0, 10_000)).toBeNull(); // too old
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