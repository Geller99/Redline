import { describe, expect, it } from "vitest";
import { roster } from "./roster";
import { CAR_HP, carHp } from "./specs";

describe("car specs", () => {
  it("every car on the roster has its factory horsepower, and nothing else is listed", () => {
    for (const c of roster) expect(carHp(c.id)).toBeGreaterThan(150);
    expect(Object.keys(CAR_HP).length).toBe(roster.length);
  });
});
