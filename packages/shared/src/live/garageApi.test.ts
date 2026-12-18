import { describe, expect, it } from "vitest";
import { fixBoth, garageCar, jobFor, needsCarCheck, parseGarageReport, parseRepairRequest } from "./garageApi";

const worn = { engineHealth: 52, tireHealth: 61 }; // the CarCheck design's Corvette

describe("car check", () => {
  it("shows only when engine or tires are under 75%", () => {
    expect(needsCarCheck({ engineHealth: 75, tireHealth: 75 })).toBe(false);
    expect(needsCarCheck({ engineHealth: 74.9, tireHealth: 100 })).toBe(true);
    expect(needsCarCheck({ engineHealth: 100, tireHealth: 60 })).toBe(true);
  });

  it("a car with no garage row is fresh", () => {
    expect(garageCar({ balance: 0, cars: {} }, "corvette-z06")).toEqual({ engineHealth: 100, tireHealth: 100, racesSinceFix: 0 });
  });

  it("prices each tile like the pit lane, and FIX BOTH is their total", () => {
    expect(jobFor(1000, worn, "engine")).toMatchObject({ service: "rebuild", cost: 96 });
    expect(jobFor(1000, worn, "tires")).toMatchObject({ service: "newTires", cost: 20 });
    expect(fixBoth(1000, worn)?.reduce((sum, q) => sum + q.cost, 0)).toBe(116);
  });

  it("no FIX BOTH when you can't afford both", () => {
    expect(fixBoth(100, worn)).toBeNull();
    expect(fixBoth(1000, { engineHealth: 100, tireHealth: 100 })).toBeNull(); // nothing to fix
  });
});

describe("parseRepairRequest", () => {
  it("accepts one or both parts of a real car", () => {
    expect(parseRepairRequest({ carId: "corvette-z06", services: ["rebuild", "newTires"] })).toEqual({ carId: "corvette-z06", services: ["rebuild", "newTires"] });
    expect(parseRepairRequest({ carId: "corvette-z06", services: ["patch"] })).toEqual({ carId: "corvette-z06", services: ["patch"] });
  });

  it("rejects unknown cars, unknown services and two jobs on one part", () => {
    expect(parseRepairRequest({ carId: "batmobile", services: ["rebuild"] })).toBeNull();
    expect(parseRepairRequest({ carId: "corvette-z06", services: ["turbo"] })).toBeNull();
    expect(parseRepairRequest({ carId: "corvette-z06", services: [] })).toBeNull();
    expect(parseRepairRequest({ carId: "corvette-z06", services: ["rebuild", "patch"] })).toBeNull();
    expect(parseRepairRequest({ carId: "corvette-z06", services: ["newTires", "usedTires"] })).toBeNull();
    expect(parseRepairRequest(null)).toBeNull();
  });
});

describe("parseGarageReport", () => {
  it("rebuilds a good report and drops extra fields", () => {
    const body = { balance: 1190, cars: { "corvette-z06": { ...worn, racesSinceFix: 4, owner: "x" } }, admin: true };
    expect(parseGarageReport(body)).toEqual({ balance: 1190, cars: { "corvette-z06": { ...worn, racesSinceFix: 4 } } });
  });

  it("rejects bad health or counts", () => {
    expect(parseGarageReport({ balance: 10, cars: { c: { engineHealth: 140, tireHealth: 50, racesSinceFix: 1 } } })).toBeNull();
    expect(parseGarageReport({ balance: 10, cars: { c: { engineHealth: 40, tireHealth: 50, racesSinceFix: -1 } } })).toBeNull();
    expect(parseGarageReport({ balance: "lots", cars: {} })).toBeNull();
  });
});
