import { describe, expect, it } from "vitest";
import { RANKS, RANK_COLORS, parseRank, rankMove, rankStanding, type RankRace } from "./ranks";

const W: RankRace = { won: true, vsCrew: false };
const L: RankRace = { won: false, vsCrew: false };
const CL: RankRace = { won: false, vsCrew: true }; // loss to a crew driver
const CW: RankRace = { won: true, vsCrew: true }; // win over a crew driver

// n copies of a race result.
const times = (n: number, race: RankRace): RankRace[] => Array.from({ length: n }, () => race);

describe("rankStanding", () => {
  it("keeps new drivers ROOKIE for their first 5 races, filling the bar as they go", () => {
    expect(rankStanding([])).toEqual({ rank: "ROOKIE", score: 0, bar: 0, races: 0 });
    expect(rankStanding(times(3, W))).toMatchObject({ rank: "ROOKIE", score: 3, bar: 0.6, races: 3 });
    expect(rankStanding(times(5, W)).rank).toBe("HOTSHOT"); // a perfect start, but it takes 8 races for KINGPIN
    expect(rankStanding(times(8, W)).rank).toBe("KINGPIN");
  });

  it("matches the mockups: 13–7 is KINGPIN, 11–9 is HOTSHOT", () => {
    expect(rankStanding([...times(13, W), ...times(7, L)])).toMatchObject({ rank: "KINGPIN", score: 6 });
    expect(rankStanding([...times(11, W), ...times(9, L)])).toMatchObject({ rank: "HOTSHOT", score: 2 });
  });

  it("uses each rank's floor as its first score", () => {
    const at = (wins: number) => rankStanding([...times(wins, W), ...times(20 - wins, L)]);
    expect(at(7).rank).toBe("ROOKIE"); // -6
    expect(at(8).rank).toBe("HOTSHOT"); // -4
    expect(at(11).rank).toBe("HOTSHOT"); // +2
    expect(at(12).rank).toBe("KINGPIN"); // +4
    expect(at(14).rank).toBe("KINGPIN"); // +8
    expect(at(15).rank).toBe("OUTLAW"); // +10
    expect(at(17).rank).toBe("OUTLAW"); // +14
    expect(at(18).rank).toBe("WANTED"); // +16
    expect(at(20)).toMatchObject({ rank: "WANTED", score: 20, bar: 1 });
    expect(at(0)).toMatchObject({ rank: "ROOKIE", score: -20, bar: 0 });
  });

  it("a hot streak can't jump ranks: OUTLAW takes 15 races, WANTED all 20", () => {
    expect(rankStanding(times(6, W)).rank).toBe("HOTSHOT");
    expect(rankStanding(times(12, W)).rank).toBe("KINGPIN"); // +12, but only 12 races
    expect(rankStanding(times(15, W)).rank).toBe("OUTLAW");
    expect(rankStanding(times(19, W)).rank).toBe("OUTLAW"); // +19, one race short of WANTED
    expect(rankStanding(times(20, W)).rank).toBe("WANTED");
  });

  it("counts a loss to a crew driver as half, and a crew win as a full win", () => {
    expect(rankStanding([...times(5, W), CL]).score).toBe(4.5);
    expect(rankStanding(times(5, CW)).score).toBe(5);
    // 2.5 hasn't reached KINGPIN's floor of 3
    expect(rankStanding([...times(3, W), CL]).score).toBe(2.5);
    expect(rankStanding([W, W, W, CL, W, L, L, CL, W]).score).toBe(2);
  });

  it("only counts the newest 20 races", () => {
    const standing = rankStanding([...times(30, L), ...times(20, W)]);
    expect(standing).toMatchObject({ rank: "WANTED", score: 20, races: 20 });
  });

  it("places the bar inside the rank", () => {
    // KINGPIN runs +3 up to OUTLAW's +10, so +6 is 3/7 of the way
    expect(rankStanding([...times(13, W), ...times(7, L)]).bar).toBeCloseTo(3 / 7);
    // KINGPIN floor
    expect(rankStanding([...times(10, W), ...times(7, L)]).bar).toBe(0);
  });
});

describe("rankMove", () => {
  it("compares two ranks", () => {
    expect(rankMove("HOTSHOT", "KINGPIN")).toBe("up");
    expect(rankMove("WANTED", "ROOKIE")).toBe("down");
    expect(rankMove("OUTLAW", "OUTLAW")).toBe("same");
  });
});

describe("parseRank and colors", () => {
  it("parses known ranks only", () => {
    for (const r of RANKS) expect(parseRank(r)).toBe(r);
    expect(parseRank("kingpin")).toBeNull();
    expect(parseRank(3)).toBeNull();
  });

  it("gives every rank its color", () => {
    expect(RANK_COLORS).toEqual({ ROOKIE: "#c98a4f", HOTSHOT: "#c9d2de", KINGPIN: "#f3c55a", OUTLAW: "#b07cff", WANTED: "#ff4d5e" });
  });
});