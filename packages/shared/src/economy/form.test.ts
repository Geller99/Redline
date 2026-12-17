import { describe, expect, it } from "vitest";
import { FORM_WINDOW, MAX_PAYOUT_RATES, MIN_PAYOUT_RATE, formRate, offerFor, recordForm, type Form } from "./form";
import { recordStats } from "./stats";
import type { Difficulty } from "../sim/difficulty";

// Builds a form by playing the same paid race `times` times (Street unless told otherwise).
const play = (form: Form, times: number, entry: number, won: boolean, difficulty: Difficulty = "street"): Form =>
  Array.from({ length: times }).reduce<Form>((f) => recordForm(f, difficulty, entry, won), form);

describe("form odds", () => {
  it("a fresh player is offered the ceiling in both formats", () => {
    expect(formRate({}, "sport", "bestOf1")).toBe(MAX_PAYOUT_RATES.sport);
    expect(formRate({}, "sport", "bestOf3")).toBe(MAX_PAYOUT_RATES.sport);
    expect(offerFor({}, 100, "underground", "bestOf1")).toBe(250);
  });

  it("a winning streak sinks the odds to the floor", () => {
    expect(formRate(play({}, 20, 250, true), "street", "bestOf1")).toBe(MIN_PAYOUT_RATE);
  });

  it("losses lengthen the odds again", () => {
    const streak = play({}, 20, 250, true);
    expect(formRate(play(streak, 5, 250, false), "street", "bestOf1")).toBeGreaterThan(MIN_PAYOUT_RATE);
  });

  it("throwing cheap races barely helps", () => {
    const strong = play({}, 10, 250, true, "elite"); // Elite: a wide range between floor and ceiling
    const before = formRate(strong, "elite", "bestOf1");
    const thrownCheap = formRate(play(strong, 6, 25, false, "elite"), "elite", "bestOf1") - before;
    const lostBig = formRate(play(strong, 6, 250, false, "elite"), "elite", "bestOf1") - before;
    expect(lostBig).toBeGreaterThan(thrownCheap * 4); // six 25 CR losses move the odds far less than six 250 CR ones
  });

  it("only the last 20 races count", () => {
    const form = play({}, FORM_WINDOW + 5, 100, true);
    expect(form.street?.length).toBe(FORM_WINDOW);
  });

  it("each difficulty has its own form", () => {
    expect(formRate(play({}, 20, 250, true), "sport", "bestOf1")).toBe(MAX_PAYOUT_RATES.sport);
  });

  it("best of 3 is offered no more than best of 1 on the same form", () => {
    const form = play({}, 8, 250, true);
    expect(formRate(form, "street", "bestOf3") <= formRate(form, "street", "bestOf1")).toBe(true);
  });
});

describe("stats", () => {
  it("counts races and wins per difficulty", () => {
    const stats = recordStats(recordStats(recordStats({}, "sport", true), "sport", false), "elite", true);
    expect(stats).toEqual({ sport: { races: 2, wins: 1 }, elite: { races: 1, wins: 1 } });
  });
});