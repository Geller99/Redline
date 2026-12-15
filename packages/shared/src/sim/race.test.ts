import { describe, expect, it } from "vitest";
import { roster } from "../cars/roster";
import type { CarProfile } from "../cars/types";
import type { Driver } from "./actions";
import { createAiDriver } from "./ai";
import { IDLE_RPM } from "./carState";
import { DIFFICULTIES } from "./difficulty";
import { buildGearing } from "./gearing";
import type { InputLog } from "./inputs";
import {
  MAX_RACE_S, addInput, advanceRace, raceResult, simulateRace, startRace, type RaceSetup,
} from "./race";

const QUARTER_MILE_M = 402.336;

const carById = (id: string): CarProfile => {
  const car = roster.find((c) => c.id === id);
  if (!car) throw new Error(`No car ${id}`);
  return car;
};

const car = carById("mustang-gt");
const human: Driver = {
  car,
  gearing: buildGearing(car),
  skillScale: DIFFICULTIES.sport.skillScale,
  tracksWear: true,
  engineHealth: 100,
  tireHealth: 100,
};

// When to tap so the launch locks right on the RWD target (57% of redline).
const targetRpm = 0.57 * car.redlineRpm;
const launchT = ((targetRpm - IDLE_RPM) / (car.revLimiterRpm - IDLE_RPM)) * 2.8 - 3;

const shiftingLog: InputLog = [
  { t: launchT, type: "launch" },
  { t: 1.6, type: "shift" },
  { t: 3.0, type: "shift" },
  { t: 4.4, type: "shift" },
  { t: 5.8, type: "shift" },
  { t: 7.2, type: "shift" },
];

const raceWith = (inputs: InputLog, seed = "test"): RaceSetup => ({
  seed,
  finishM: QUARTER_MILE_M,
  racers: [
    { kind: "human", driver: human, inputs },
    { kind: "ai", driver: createAiDriver(carById("chevrolet-camaro-ss"), "sport"), difficulty: "sport" },
  ],
});

const aiVsAi = (seed: string): RaceSetup => ({
  seed,
  finishM: QUARTER_MILE_M,
  racers: [
    { kind: "ai", driver: createAiDriver(car, "sport"), difficulty: "sport" },
    { kind: "ai", driver: createAiDriver(carById("chevrolet-camaro-ss"), "sport"), difficulty: "sport" },
  ],
});

describe("simulateRace", () => {
  it("same setup gives the same result", () => {
    expect(simulateRace(raceWith(shiftingLog))).toEqual(simulateRace(raceWith(shiftingLog)));
  });

  it("different seeds give different races", () => {
    expect(simulateRace(aiVsAi("a"))).not.toEqual(simulateRace(aiVsAi("b")));
  });

  it("AI finishes a quarter mile in a realistic time", () => {
    for (const racer of simulateRace(aiVsAi("a")).racers) {
      expect(racer.finishTimeS).toBeGreaterThan(5);
      expect(racer.finishTimeS).toBeLessThan(15);
    }
  });

  it("a human who does nothing loses to the AI", () => {
    expect(simulateRace(raceWith([])).winner).toBe(1);
  });

  it("shifting beats never shifting", () => {
    const shifted = simulateRace(raceWith(shiftingLog)).racers[0]?.finishTimeS ?? Infinity;
    const stuck = simulateRace(raceWith([])).racers[0]?.finishTimeS ?? Infinity;
    expect(shifted).toBeLessThan(stuck);
  });

  it("rejects an invalid input log", () => {
    expect(() => simulateRace(raceWith([{ t: 1, type: "launch" }]))).toThrow();
  });
});

describe("live play", () => {
  it("playing live gives the same result as replaying the log", () => {
    const replay = simulateRace(raceWith(shiftingLog));

    const live = startRace(raceWith([]));
    for (const input of shiftingLog) {
      advanceRace(live, input.t);
      expect(addInput(live, 0, input)).toBe(true);
    }
    advanceRace(live, MAX_RACE_S);

    expect(raceResult(live)).toEqual(replay);
  });

  it("refuses an input from the past", () => {
    const run = startRace(raceWith([]));
    advanceRace(run, 2);
    expect(addInput(run, 0, { t: 1, type: "shift" })).toBe(false);
  });
});