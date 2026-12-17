import { describe, expect, it } from "vitest";
import { applyWear, canRace, conditionOf, quotes, raceWear, repair } from "./garage";
import { offerFor } from "./form";
import { enterSeries, isSeriesOver, recordRace, refundIfBroke, wonSeries, type Series } from "./series";

describe("series", () => {
  const bestOf3: Series = { format: "bestOf3", entry: 50, payout: 75, rivalCarId: "camaro", wins: 0, losses: 0 };

  it("entering pays the entry and locks in the payout", () => {
    const entered = enterSeries(1000, "bestOf3", 50, "sport", "camaro", {}); // {} = a fresh player's form
    expect(entered?.credits).toBe(950);
    expect(entered?.series.payout).toBe(75);
  });

  it("can't enter without the credits", () => {
    expect(enterSeries(40, "bestOf1", 50, "sport", "camaro", {})).toBeNull();
  });

  it("harder AI pays more (a fresh player is offered each difficulty's ceiling)", () => {
    expect(offerFor({}, 100, "street", "bestOf1")).toBe(120);
    expect(offerFor({}, 100, "underground", "bestOf1")).toBe(250);
  });

  it("best of 3 needs two wins, then pays the locked-in payout", () => {
    const afterWin = recordRace(950, bestOf3, true);
    expect(isSeriesOver(afterWin.series)).toBe(false);
    expect(afterWin.paid).toBe(0);

    const afterLoss = recordRace(afterWin.credits, afterWin.series, false);
    const final = recordRace(afterLoss.credits, afterLoss.series, true);
    expect(wonSeries(final.series)).toBe(true);
    expect(final.paid).toBe(75);
    expect(final.credits).toBe(1025); // started with 1000: net +25
  });

  it("losing a best of 1 pays nothing", () => {
    const lost = recordRace(950, { ...bestOf3, format: "bestOf1" }, false);
    expect(isSeriesOver(lost.series)).toBe(true);
    expect(lost.credits).toBe(950);
  });

  it("refunds only when you can't afford the cheapest entry", () => {
    expect(refundIfBroke(10)).toBe(500);
    expect(refundIfBroke(25)).toBe(25);
  });
});

describe("garage", () => {
  const supra = (engineHealth: number, tireHealth: number) => ({ "supra-mk4": { engineHealth, tireHealth } });
  const services = (credits: number, engineHealth: number, tireHealth: number, part: "engine" | "tires") =>
    quotes(credits, { engineHealth, tireHealth }, part).map((q) => q.service);

  it("a car you've never driven is fresh", () => {
    expect(conditionOf({}, "supra-mk4")).toEqual({ engineHealth: 100, tireHealth: 100 });
  });

  it("every race costs base wear on top of driving wear", () => {
    expect(raceWear({ engine: 2, tires: 0 }, 402.336)).toEqual({ engine: 3.7, tires: 5 });
  });

  it("clean quarter-mile tires reach 75% in about 5 races; the engine lasts about 15", () => {
    const perRace = raceWear({ engine: 0, tires: 0 }, 402.336);
    expect(Math.round(25 / perRace.tires)).toBe(5);
    expect(Math.round(25 / perRace.engine)).toBe(15);
  });

  it("health never drops below zero, and zero means no racing", () => {
    const garage = applyWear({}, "supra-mk4", { engine: 30, tires: 120 });
    expect(conditionOf(garage, "supra-mk4")).toEqual({ engineHealth: 70, tireHealth: 0 });
    expect(canRace(conditionOf(garage, "supra-mk4"))).toBe(false);
  });

  it("a rebuild costs 2 CR per percent, new tires half a credit", () => {
    const [rebuild] = quotes(1000, { engineHealth: 77.4, tireHealth: 67 }, "engine");
    const [newTires] = quotes(1000, { engineHealth: 77.4, tireHealth: 67 }, "tires");
    expect(rebuild).toEqual({ service: "rebuild", cost: 46, healthAfter: 100 }); // 45.2 rounds up
    expect(newTires).toEqual({ service: "newTires", cost: 17, healthAfter: 100 }); // 16.5 rounds up
  });

  it("nothing to quote on a healthy part", () => {
    expect(services(1000, 100, 100, "engine")).toEqual([]);
  });

  it("patch is offered only when it fixes less than a rebuild would", () => {
    expect(services(1000, 50, 100, "engine")).toEqual(["rebuild", "patch"]);
    expect(services(1000, 80, 100, "engine")).toEqual(["rebuild"]);
  });

  it("used tires are offered only when you can't afford new ones", () => {
    expect(services(1000, 100, 10, "tires")).toEqual(["newTires"]);
    expect(services(30, 100, 10, "tires")).toEqual(["newTires", "usedTires"]); // new would be 45
  });

  it("a patch buys back 25% of engine for 50 CR", () => {
    const done = repair(500, supra(40, 100), "supra-mk4", "patch");
    expect(done?.credits).toBe(450);
    expect(done?.garage["supra-mk4"]).toEqual({ engineHealth: 65, tireHealth: 100 });
  });

  it("used tires take a broke driver to 70% for 5 CR", () => {
    const done = repair(30, supra(50, 0), "supra-mk4", "usedTires");
    expect(done?.credits).toBe(25);
    expect(done?.garage["supra-mk4"]).toEqual({ engineHealth: 50, tireHealth: 70 });
  });

  it("won't do a job the shop isn't offering or you can't afford", () => {
    expect(repair(1000, supra(50, 0), "supra-mk4", "usedTires")).toBeNull(); // can afford new
    expect(repair(20, supra(50, 100), "supra-mk4", "rebuild")).toBeNull();
    expect(repair(500, supra(50, 100), "supra-mk4", "newTires")).toBeNull();
  });
});