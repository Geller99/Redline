import { describe, expect, it } from "vitest";
import { nameProblem } from "../accounts/names";
import { roster } from "../cars/roster";
import { potFor } from "../live/money";
import { liveSetup } from "../live/referee";
import { simulateRace } from "../sim/race";
import {
  AI_LEVELS,
  CREW,
  BOSS_CREW,
  crewAfterRace,
  crewCar,
  crewOnAsk,
  crewLevel,
  crewMatches,
  crewRace,
  crewRacesFor,
  crewReadyDelayMs,
  crewSkill,
  isCrewId,
  pickCrew,
} from "./crew";

const DAY = 86_400_000;

describe("the crews", () => {
  it("200 drivers in 8 crews, every name a valid, unique driver name", () => {
    expect(CREW).toHaveLength(200);
    expect(new Set(CREW.map((d) => d.crew)).size).toBe(8);
    expect(new Set(CREW.map((d) => d.name.toLowerCase())).size).toBe(200);
    for (const d of CREW) {
      expect(nameProblem(d.name)).toBeNull();
      expect(isCrewId(d.id)).toBe(true);
    }
  });

  it("skill drifts over the weeks on the sim's four AI levels; the boss crew stays at legend", () => {
    const moved = CREW.filter((d) => {
      const levels = new Set(Array.from({ length: 60 }, (_, day) => crewLevel(d, day * DAY)));
      for (const l of levels) expect(d.crew === BOSS_CREW ? ["legend"] : AI_LEVELS).toContain(l); // the boss crew sits at legend
      return levels.size > 1;
    });
    expect(moved.length).toBeGreaterThan(100);
  });

  it("a driver always takes the same car in a tier, and it's from that tier", () => {
    const d = CREW[7]!;
    for (const tier of ["street", "sport", "elite"] as const) {
      const car = crewCar(d, tier);
      expect(roster.find((c) => c.id === car)?.tier).toBe(tier);
      expect(crewCar(d, tier)).toBe(car);
    }
  });

  it("names read like people's handles: no shouting, a few numbers, hardly any underscores", () => {
    expect(CREW.filter((d) => d.name === d.name.toUpperCase()).length).toBeLessThan(10);
    expect(CREW.filter((d) => /\d/.test(d.name)).length).toBeGreaterThan(30);
    expect(CREW.filter((d) => d.name.includes("_")).length).toBeLessThan(10);
    expect(CREW.find((d) => d.id === "crew_viper")?.name).toBe("Marcus"); // ids never change
  });

  it("four moods, spread across the crews", () => {
    const moods = new Map<string, number>();
    for (const d of CREW) moods.set(d.mood, (moods.get(d.mood) ?? 0) + 1);
    expect([...moods.keys()].sort()).toEqual(["decline", "flake", "once", "quiet"]);
    for (const n of moods.values()) expect(n).toBeGreaterThan(20);
  });

  it("after a race: 'once' offers then walks next time; broke drivers just go", () => {
    expect(crewAfterRace("once", 1, true, "s", 0).offerAt).not.toBeNull();
    expect(crewAfterRace("once", 2, true, "s", 0)).toMatchObject({ offerAt: null });
    expect(crewAfterRace("quiet", 1, false, "s", 0).leaveAt).not.toBeNull();
    expect(crewOnAsk("decline", { offerAt: null, leaveAt: null }, "s", 0).offerAt).toBeNull();
  });

  it("the Money Shifters: always legend, and they only ever meet WANTED drivers", () => {
    const boss = CREW.filter((d) => d.crew === BOSS_CREW);
    expect(boss).toHaveLength(25);
    for (const day of [0, 10, 30]) for (const d of boss) expect(crewLevel(d, day * DAY)).toBe("legend");
    for (const rank of ["ROOKIE", "HOTSHOT", "KINGPIN", "OUTLAW"] as const) {
      for (let roll = 0; roll < 1; roll += 0.05) expect(pickCrew(boss, rank, 0, roll)).toBeNull(); // nobody else gets them
    }
    expect(pickCrew(boss, "WANTED", 0, 0.5)?.crew).toBe(BOSS_CREW);
  });

  it("picks a crew driver near your rank when one is free", () => {
    const now = 40 * DAY;
    const wanted = pickCrew(CREW, "WANTED", now, 0.5);
    const rookie = pickCrew(CREW, "ROOKIE", now, 0.5);
    expect(crewSkill(wanted!, now)).toBeGreaterThan(crewSkill(rookie!, now));
    expect(Math.abs(crewSkill(wanted!, now) - 2.4)).toBeLessThanOrEqual(0.6); // WANTED meets elite, some underground
    expect(pickCrew([], "KINGPIN", now, 0.1)).toBeNull();
  });

  it("taps READY 1.5–4 s into the lobby", () => {
    for (const seed of ["48217-0", "11111-3", "90000-1"]) {
      const ms = crewReadyDelayMs(seed);
      expect(ms).toBeGreaterThanOrEqual(1500);
      expect(ms).toBeLessThan(4000);
    }
  });
});

describe("crew-vs-crew batches", () => {
  it("2 to 8 races a batch: busiest at the US evening peak", () => {
    const peak = crewRacesFor(Date.UTC(2026, 11, 19, 2));
    const quiet = crewRacesFor(Date.UTC(2026, 11, 19, 14));
    expect(peak).toBe(8);
    expect(quiet).toBe(2);
  });

  it("pairs each driver once, skips the broke, and plays for 100 only when both can afford it", () => {
    const pool = CREW.slice(0, 10).map((driver, i) => ({ driver, credits: i < 2 ? 10 : i % 2 === 0 ? 60 : 500 }));
    const matches = crewMatches(pool, 8, "batch-1");
    expect(matches.length).toBe(4); // 8 can afford, so 4 pairs
    const ids = matches.flatMap((m) => [m.a.id, m.b.id]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain(CREW[0]!.id);
    for (const m of matches) {
      const credits = (id: string) => pool.find((p) => p.driver.id === id)!.credits;
      if (m.stake === 100) expect(Math.min(credits(m.a.id), credits(m.b.id))).toBeGreaterThanOrEqual(100);
    }
    expect(crewMatches(pool, 8, "batch-1")).toEqual(matches); // seeded
  });

  it("crews race every live distance, so each RANKINGS tab has times", () => {
    const pool = CREW.map((driver) => ({ driver, credits: 500 }));
    const distances = new Set(Array.from({ length: 6 }, (_, i) => crewMatches(pool, 8, `batch-${i}`)).flat().map((m) => m.finishM));
    expect([...distances].sort((x, y) => x - y)).toEqual([201.168, 402.336, 804.672]);
    const half = crewRace({ a: CREW[3]!, b: CREW[40]!, tier: "elite", stake: 50, finishM: 804.672 }, "CREW-2", 1000);
    expect(half.record.settings.finishM).toBe(804.672);
  });

  it("one race, saved like a live race: replayable, with the stakes and the pot", () => {
    const m = { a: CREW[3]!, b: CREW[40]!, tier: "sport" as const, stake: 50 as const, finishM: 804.672 };
    const { record, changes } = crewRace(m, "CREW-1000-0", 1000);
    expect(crewRace(m, "CREW-1000-0", 1000).record).toEqual(record); // the same id gives the same race
    expect(record.entries.map((e) => e.vsCrew)).toEqual([true, true]);
    expect(record.entries.every((e) => e.ai !== null && e.taps.length === 0)).toBe(true);
    // A replay from the saved rows drives exactly the same race.
    const racers = record.entries.map((e) => ({ carId: e.carId, condition: e.condition, ai: e.ai }));
    const replayed = simulateRace(liveSetup(record.seed, record.settings, racers, [[], []]));
    expect(replayed.racers.map((r) => r.finishTimeS)).toEqual(record.entries.map((e) => e.timeS));
    // Two stakes out, the pot to the winner.
    const net = changes.reduce((sum, c) => sum + c.credits, 0);
    expect(net).toBe(record.winner === null ? 0 : potFor(50) - 100);
    expect(record.endedAt).toBeGreaterThan(record.startAt);
  });
});
