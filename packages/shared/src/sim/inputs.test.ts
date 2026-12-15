import { describe, expect, it } from "vitest";
import { isValidLog } from "./inputs";

describe("isValidLog", () => {
  it("accepts a normal race", () => {
    expect(isValidLog([
      { t: -1.2, type: "launch" },
      { t: 0.9, type: "shift" },
      { t: 2.1, type: "nos" },
    ])).toBe(true);
  });

  it("accepts an empty log", () => {
    expect(isValidLog([])).toBe(true);
  });

  it("rejects inputs out of order", () => {
    expect(isValidLog([{ t: 1.0, type: "shift" }, { t: 0.5, type: "shift" }])).toBe(false);
  });

  it("rejects a launch after the green light", () => {
    expect(isValidLog([{ t: 0.3, type: "launch" }])).toBe(false);
  });

  it("rejects two launches", () => {
    expect(isValidLog([{ t: -2, type: "launch" }, { t: -1, type: "launch" }])).toBe(false);
  });

  it("rejects a shift before the green light", () => {
    expect(isValidLog([{ t: -0.5, type: "shift" }])).toBe(false);
  });

  it("rejects a non-finite time", () => {
    expect(isValidLog([{ t: NaN, type: "shift" }])).toBe(false);
  });
});