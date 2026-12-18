import { describe, expect, it } from "vitest";
import { parseRankingDistance, parseRankings, pinnedRow, placeRows, rankingMeters, type Rankings } from "./rankings";

const driver = (id: string) => ({ id, name: id.toUpperCase(), crew: null });

describe("rankings", () => {
  it("knows the three distances", () => {
    expect(parseRankingDistance("quarter")).toBe("quarter");
    expect(parseRankingDistance("mile")).toBeNull();
    expect(rankingMeters("eighth")).toBe(201.168);
    expect(rankingMeters("half")).toBe(804.672);
  });

  it("places rows; equal times share a place", () => {
    const rows = placeRows([
      { driver: driver("a"), timeS: 5.4 },
      { driver: driver("b"), timeS: 5.5 },
      { driver: driver("c"), timeS: 5.5 },
      { driver: driver("d"), timeS: 6.1 },
    ]);
    expect(rows.map((r) => r.place)).toEqual([1, 2, 2, 4]);
  });

  it("pins your row only when it isn't in the list", () => {
    const you = { place: 31, driver: driver("me"), timeS: 6.412 };
    const base: Rankings = { distance: "quarter", rows: [{ place: 1, driver: driver("a"), timeS: 5.4 }], you };
    expect(pinnedRow(base, "me")).toEqual(you);
    expect(pinnedRow({ ...base, rows: [...base.rows, { ...you, place: 2 }] }, "me")).toBeNull();
    expect(pinnedRow({ ...base, you: null }, "me")).toBeNull();
  });

  it("parses the answer, and refuses a bad one", () => {
    const good = { distance: "quarter", rows: [{ place: 1, driver: driver("a"), timeS: 5.4 }], you: null };
    expect(parseRankings(good)).toEqual(good);
    expect(parseRankings({ ...good, distance: "mile" })).toBeNull();
    expect(parseRankings({ ...good, rows: [{ place: 0, driver: driver("a"), timeS: 5.4 }] })).toBeNull();
    expect(parseRankings({ ...good, you: { place: 2 } })).toBeNull();
  });
});
