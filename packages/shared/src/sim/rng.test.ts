import { describe, expect, it } from "vitest";
import { createRng } from "./rng";

describe("createRng", () => {
  it("same seed gives the same sequence", () => {
    const a = createRng("race-1");
    const b = createRng("race-1");
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("different seeds give different sequences", () => {
    const a = createRng("race-1");
    const b = createRng("race-2");
    expect([a(), a(), a()]).not.toEqual([b(), b(), b()]);
  });

  it("always returns a number from 0 up to (not including) 1", () => {
    const rng = createRng("bounds");
    for (let i = 0; i < 1000; i++) {
      const n = rng();
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });
});