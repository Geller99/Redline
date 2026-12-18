import { describe, expect, it } from "vitest";
import { STRIP_LIMIT, agoText, isDayRecord, lossesInARow, mergeStrip, parseFeed, raceEvent, utcDayStart, type BrokeEvent, type StripRace } from "./feed";

const DAY = Date.UTC(2026, 11, 18); // midnight UTC, Dec 18
const jay = { id: "jay", name: "Jay", crew: null };
const kay = { id: "kay", name: "Kay", crew: null };

const race = (over: Partial<StripRace> = {}): StripRace => ({
  id: "48217-1", endedAt: DAY + 3_600_000, finishM: 402.336, winner: jay, loser: kay,
  winnerS: 6.4, loserS: 6.5, bestBeforeS: null, ...over,
});

describe("today's records", () => {
  it("the day starts at midnight UTC", () => {
    expect(utcDayStart(DAY + 23 * 3_600_000)).toBe(DAY);
    expect(utcDayStart(DAY - 1)).toBe(DAY - 86_400_000);
  });

  it("the first time today is a record; a quicker one later is too; a slower one isn't", () => {
    expect(isDayRecord(race(), DAY)).toBe(true);
    expect(isDayRecord(race({ bestBeforeS: 6.5 }), DAY)).toBe(true);
    expect(isDayRecord(race({ bestBeforeS: 6.3 }), DAY)).toBe(false);
    expect(isDayRecord(race({ bestBeforeS: 6.4 }), DAY)).toBe(false); // equalling it isn't setting it
  });

  it("yesterday's races and forfeit wins with no time are never records", () => {
    expect(isDayRecord(race({ endedAt: DAY - 1 }), DAY)).toBe(false);
    expect(isDayRecord(race({ winnerS: null }), DAY)).toBe(false);
  });

  it("a race becomes a race or record event", () => {
    expect(raceEvent(race(), DAY).kind).toBe("record");
    expect(raceEvent(race({ bestBeforeS: 6 }), DAY)).toMatchObject({ kind: "race", id: "48217-1", winner: jay, loser: kay });
  });
});

describe("the strip", () => {
  it("counts the losses a driver ends on", () => {
    expect(lossesInARow([false, false, false, true, false])).toBe(3);
    expect(lossesInARow([false, false])).toBe(2);
    expect(lossesInARow([true])).toBe(0);
    expect(lossesInARow([])).toBe(0);
  });

  it("merges races and broke lines newest first, at most STRIP_LIMIT", () => {
    const broke: BrokeEvent = { kind: "broke", id: "b1", at: DAY + 5, driver: kay, lostInARow: 6 };
    const races = Array.from({ length: STRIP_LIMIT }, (_, i) => raceEvent(race({ id: `r${i}`, endedAt: DAY + i * 2 }), DAY));
    const strip = mergeStrip(races, [broke]);
    expect(strip).toHaveLength(STRIP_LIMIT);
    expect(strip[0]?.id).toBe(`r${STRIP_LIMIT - 1}`);
    expect(strip.some((e) => e.id === "b1")).toBe(true);
    expect(strip.some((e) => e.id === "r0")).toBe(false); // the oldest one fell off
  });

  it("says how long ago", () => {
    expect(agoText(DAY, DAY + 20_000)).toBe("just now");
    expect(agoText(DAY, DAY + 2 * 60_000)).toBe("2m ago");
    expect(agoText(DAY, DAY + 3 * 3_600_000)).toBe("3h ago");
    expect(agoText(DAY, DAY + 49 * 3_600_000)).toBe("2d ago");
  });
});

describe("parseFeed", () => {
  const good = {
    online: 3,
    racesNow: 1,
    strip: [
      { ...raceEvent(race(), DAY) },
      { kind: "broke", id: "b1", at: DAY, driver: { id: null, name: "Midnight", crew: null }, lostInARow: 6 },
    ],
  };

  it("takes a good answer", () => {
    expect(parseFeed(good)).toEqual(good);
  });

  it("refuses a bad one", () => {
    expect(parseFeed(null)).toBeNull();
    expect(parseFeed({ ...good, online: -1 })).toBeNull();
    expect(parseFeed({ ...good, strip: [{ kind: "race", id: "x", at: 1 }] })).toBeNull();
    expect(parseFeed({ ...good, strip: [{ ...good.strip[1], lostInARow: 1.5 }] })).toBeNull();
    expect(parseFeed({ ...good, strip: [{ ...good.strip[0], winnerS: 0 }] })).toBeNull();
  });
});
