import { describe, expect, it } from "vitest";
import { NAME_MAX, parseClientMessage } from "./protocol";

const parse = (value: unknown) => parseClientMessage(JSON.stringify(value));

describe("parseClientMessage", () => {
  it("accepts every valid message", () => {
    expect(parse({ type: "join", playerId: "p1", name: "Havoc", carId: "corvette-z06" })).toEqual({
      type: "join", playerId: "p1", name: "Havoc", carId: "corvette-z06",
    });
    expect(parse({ type: "car", carId: "mustang-gt" })).toEqual({ type: "car", carId: "mustang-gt" });
    for (const type of ["ready", "unready", "leave", "rematch"]) expect(parse({ type })).toEqual({ type });
    expect(parse({ type: "ping", sentAt: 1000 })).toEqual({ type: "ping", sentAt: 1000 });
    expect(parse({ type: "tap", input: { t: 1.5, type: "shift" } })).toEqual({ type: "tap", input: { t: 1.5, type: "shift" } });
    expect(parse({ type: "beat", t: 2.3 })).toEqual({ type: "beat", t: 2.3 });
    expect(parse({ type: "repair", service: "newTires" })).toEqual({ type: "repair", service: "newTires" });
  });

  it("rejects text that isn't a JSON object", () => {
    expect(parseClientMessage("not json")).toBeNull();
    expect(parse([1, 2])).toBeNull();
    expect(parse("ready")).toBeNull();
    expect(parse(null)).toBeNull();
  });

  it("rejects unknown types and missing fields", () => {
    expect(parse({ type: "cheat" })).toBeNull();
    expect(parse({ type: "car" })).toBeNull();
    expect(parse({ type: "ping", sentAt: "now" })).toBeNull();
    expect(parse({ type: "beat" })).toBeNull();
    expect(parse({ type: "repair", service: "turbo" })).toBeNull();
  });

  it("cleans names and rejects bad ones", () => {
    const join = (name: unknown) => parse({ type: "join", playerId: "p1", name, carId: "c" });
    expect(join("  Big   Jay ")).toMatchObject({ name: "Big Jay" });
    expect(join("   ")).toBeNull();
    expect(join("x".repeat(NAME_MAX + 1))).toBeNull();
    expect(join(42)).toBeNull();
  });

  it("rejects taps the sim can't use", () => {
    expect(parse({ type: "tap", input: { t: 1, type: "teleport" } })).toBeNull();
    expect(parse({ type: "tap", input: { t: "1", type: "shift" } })).toBeNull();
    expect(parse({ type: "tap" })).toBeNull();
  });

  it("drops extra fields", () => {
    expect(parse({ type: "ready", credits: 99999 })).toEqual({ type: "ready" });
    expect(parse({ type: "tap", input: { t: 1, type: "nos", boost: 10 } })).toEqual({ type: "tap", input: { t: 1, type: "nos" } });
  });
});