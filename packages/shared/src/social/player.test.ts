import { describe, expect, it } from "vitest";
import {
  CHALLENGE_MS,
  EMPTY_HUB,
  addBestNotice,
  addChallenge,
  forYouItems,
  loadedHub,
  newChallenge,
  nextHubAlarm,
  parseChallengeRequest,
  parseHubMessage,
  removeChallenge,
} from "./player";

const SETTINGS = { finishM: 402.336, difficulty: "sport", tier: "sport", stake: 50, open: false } as const;
const fromJay = newChallenge("jay", "Jay", "48217", SETTINGS, 1000);

describe("challenges in FOR YOU", () => {
  it("a challenge waits 60 s, then drops out", () => {
    const hub = addChallenge(EMPTY_HUB, fromJay, 1000);
    expect(fromJay.expiresAt).toBe(1000 + CHALLENGE_MS);
    expect(forYouItems(hub, 30_000)).toEqual([{ kind: "challenge", challenge: fromJay }]);
    expect(forYouItems(hub, 1000 + CHALLENGE_MS)).toEqual([]);
    expect(nextHubAlarm(hub)).toBe(1000 + CHALLENGE_MS);
    expect(nextHubAlarm(EMPTY_HUB)).toBeNull();
  });

  it("one challenge per challenger: a new one replaces the old; newest first", () => {
    const kay = newChallenge("kay", "Kay", "11111", SETTINGS, 2000);
    const again = newChallenge("jay", "Jay", "22222", SETTINGS, 3000);
    const hub = [fromJay, kay, again].reduce((h, c) => addChallenge(h, c, c.sentAt), EMPTY_HUB);
    expect(hub.challenges.map((c) => c.code)).toEqual(["22222", "11111"]);
  });

  it("cancelling removes it", () => {
    const hub = removeChallenge(addChallenge(EMPTY_HUB, fromJay, 1000), "jay", 2000);
    expect(hub.challenges).toEqual([]);
  });
});

describe("parsing", () => {
  it("a challenge request carries only a 5-digit room code", () => {
    expect(parseChallengeRequest({ code: "48217", stake: 9999 })).toEqual({ code: "48217" });
    expect(parseChallengeRequest({ code: "4821" })).toBeNull();
    expect(parseChallengeRequest(null)).toBeNull();
  });

  it("hub messages are checked field by field", () => {
    const text = JSON.stringify({ type: "forYou", items: [{ kind: "challenge", challenge: fromJay }] });
    expect(parseHubMessage(text)).toEqual({ type: "forYou", items: [{ kind: "challenge", challenge: fromJay }] });
    const bad = JSON.stringify({ type: "forYou", items: [{ kind: "challenge", challenge: { ...fromJay, settings: { ...SETTINGS, stake: 7 } } }] });
    expect(parseHubMessage(bad)).toBeNull();
    expect(parseHubMessage(JSON.stringify({ type: "challengeEnded", toId: "kay", reason: "expired" }))).toEqual({ type: "challengeEnded", toId: "kay", reason: "expired" });
    expect(parseHubMessage("nope")).toBeNull();
  });
});

describe("tries at your best link (P6)", () => {
  const notice = { id: "b1", fromId: null, fromName: "Sam", carId: "viper-acr", timeS: 6.401, marginS: 0.011, beat: true, at: 5_000 };

  it("stay in FOR YOU after the challenges, whether you're online or not", () => {
    const hub = addBestNotice(addChallenge(EMPTY_HUB, fromJay, 1000), notice, 5_000);
    expect(forYouItems(hub, 6_000)).toEqual([{ kind: "challenge", challenge: fromJay }, { kind: "best", notice }]);
    expect(forYouItems(hub, 1000 + CHALLENGE_MS)).toEqual([{ kind: "best", notice }]); // the challenge ran out, the try stays
  });

  it("a hub saved before P6 loads with no tries", () => {
    expect(loadedHub({ lastSeen: 7, challenges: [] })).toEqual({ lastSeen: 7, challenges: [], notices: [] });
    expect(loadedHub(undefined)).toEqual(EMPTY_HUB);
  });

  it("arrive on the socket checked like everything else", () => {
    const text = JSON.stringify({ type: "forYou", items: [{ kind: "best", notice }] });
    expect(parseHubMessage(text)).toEqual({ type: "forYou", items: [{ kind: "best", notice }] });
    expect(parseHubMessage(JSON.stringify({ type: "forYou", items: [{ kind: "best", notice: { ...notice, at: -1 } }] }))).toBeNull();
  });
});
