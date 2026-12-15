import { describe, expect, it } from "vitest";
import { roster } from "../cars/roster";
import { COOL_HEAT, IDLE_RPM, createInitialState } from "./carState";

describe("createInitialState", () => {
  const car = roster[0]!;
  const s = createInitialState(car);

  it("starts at the line, stopped, in first gear", () => {
    expect(s.distanceM).toBe(0);
    expect(s.speedMps).toBe(0);
    expect(s.gear).toBe(1);
  });

  it("idles cool with nothing used", () => {
    expect(s.rpm).toBe(IDLE_RPM);
    expect(s.heat).toBe(COOL_HEAT);
    expect(s.nos).toEqual({ leftS: 0, used: false });
    expect(s.launch).toEqual({ locked: false, rpm: IDLE_RPM });
  });

  it("has no result, wear or shifts yet", () => {
    expect(s.finishTimeS).toBeNull();
    expect(s.wear).toEqual({ engine: 0, tires: 0 });
    expect(s.shifts).toEqual([]);
  });
});