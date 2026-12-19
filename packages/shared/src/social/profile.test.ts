import { describe, expect, it } from "vitest";
import { followersLabel, parseProfile, seenAgo, streakOf, winPct, type Profile } from "./profile";

describe("profile numbers", () => {
  it("streak: W3, L1, none", () => {
    expect(streakOf([true, true, true, false])).toBe("W3");
    expect(streakOf([false, true])).toBe("L1");
    expect(streakOf([true, true])).toBe("W2");
    expect(streakOf([])).toBeNull();
  });

  it("win rate in whole percent", () => {
    expect(winPct(55, 86)).toBe(64);
    expect(winPct(0, 0)).toBeNull();
  });

  it("followers: 312 · 1.2K · 12K · 1.2M", () => {
    expect(followersLabel(312)).toBe("312");
    expect(followersLabel(1240)).toBe("1.2K");
    expect(followersLabel(12_400)).toBe("12K");
    expect(followersLabel(1_200_000)).toBe("1.2M");
  });

  it("seen ago", () => {
    const now = 10 * 24 * 3600_000;
    expect(seenAgo(now - 30_000, now)).toBe("Seen just now");
    expect(seenAgo(now - 5 * 60_000, now)).toBe("Seen 5m ago");
    expect(seenAgo(now - 2 * 3600_000, now)).toBe("Seen 2h ago");
    expect(seenAgo(now - 3 * 24 * 3600_000, now)).toBe("Seen 3d ago");
    expect(seenAgo(null, now)).toBe("Offline");
  });
});

describe("parseProfile", () => {
  const jay: Profile = {
    id: "u1", name: "Jay", crew: null, isYou: false, rank: { rank: "HOTSHOT", score: 0, bar: 0.5, races: 20 }, followers: 1240, following: true,
    stats: { bestQuarterS: 6.38, winPct: 55, races: 51, streak: "L1" }, presence: { online: false, lastSeen: 1000 },
    headToHead: { wins: 4, losses: 3 }, rivals: [],
  };

  it("round-trips a good profile and drops extras", () => {
    expect(parseProfile({ ...jay, email: "x@y.z" })).toEqual(jay);
  });

  it("carries a crew driver's tag, for their emblem", () => {
    const kayla = { ...jay, name: "Kayla", crew: "ONE_CHANCE", rivals: [{ id: "x", name: "Kofi", rank: "OUTLAW", crew: "BEARS" }] };
    expect(parseProfile(kayla)).toEqual(kayla);
  });

  it("rejects a bad rank or stats", () => {
    expect(parseProfile({ ...jay, rank: { ...jay.rank, rank: "GOD" } })).toBeNull();
    expect(parseProfile({ ...jay, stats: { ...jay.stats, races: -1 } })).toBeNull();
    expect(parseProfile({ ...jay, rivals: [{ id: "x", name: "Kay", rank: "NOPE" }] })).toBeNull();
  });
});
