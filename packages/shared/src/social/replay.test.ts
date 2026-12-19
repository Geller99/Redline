import { describe, expect, it } from "vitest";
import { parseReplay, replayLead, replaySetup, type RaceReplay } from "./replay";
import { simulateRace } from "../sim/race";

const TAPS = [{ t: -0.2, type: "launch" }, { t: 1.2, type: "shift" }, { t: 2.4, type: "shift" }, { t: 3.6, type: "shift" }] as const;

const replay = (over: Partial<RaceReplay> = {}): RaceReplay => ({
  id: "48217-1797481902104", kind: "race", at: 1797481910000, finishM: 402.336, difficulty: "sport", seed: "s1",
  drivers: [
    { driver: { id: "viper", name: "Viper", crew: "ONE_CHANCE" }, carId: "corvette-z06", condition: { engineHealth: 100, tireHealth: 100 }, taps: TAPS, timeS: 5.402, following: false },
    { driver: { id: null, name: "Ghost", crew: null }, carId: "mustang-gt", condition: { engineHealth: 80, tireHealth: 70 }, taps: TAPS.slice(0, 2), timeS: 5.511, following: null },
  ],
  ...over,
});

describe("feed replays", () => {
  it("re-simulates both cars from their taps, each as it was", () => {
    const setup = replaySetup(replay());
    expect(setup.racers).toHaveLength(2);
    expect(setup.racers[1]?.driver).toMatchObject({ engineHealth: 80, tireHealth: 70 });
    const once = simulateRace(setup);
    const again = simulateRace(replaySetup(replay()));
    expect(again.racers.map((r) => r.finishTimeS)).toEqual(once.racers.map((r) => r.finishTimeS)); // same taps, same race
  });

  it("the camera follows the quicker driver", () => {
    expect(replayLead(replay())).toBe(0);
    const [a, b] = replay().drivers;
    expect(replayLead(replay({ drivers: [{ ...a, timeS: 6 }, b] }))).toBe(1);
    expect(replayLead(replay({ drivers: [{ ...a, timeS: null }, { ...b, timeS: null }] }))).toBe(0);
  });

  it("checks the server's answer field by field", () => {
    const r = replay();
    expect(parseReplay(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(parseReplay({ ...r, kind: "movie" })).toBeNull();
    expect(parseReplay({ ...r, drivers: [r.drivers[0]] })).toBeNull();
    expect(parseReplay({ ...r, drivers: [{ ...r.drivers[0], carId: "batmobile" }, r.drivers[1]] })).toBeNull();
    expect(parseReplay({ ...r, drivers: [{ ...r.drivers[0], taps: [{ t: 3, type: "launch" }] }, r.drivers[1]] })).toBeNull();
  });
});
