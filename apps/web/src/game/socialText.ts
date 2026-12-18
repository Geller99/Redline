import { agoText, type Challenge, type FeedEvent, type HeadToHead, type ProfileStats } from "@redline/shared";
import { DISTANCES } from "./races";
import { mmss, picksLine } from "./liveText";

// How the social screens (tabs, profiles, feed, rankings) say things. Pure text, no React.

// "¼ mile" for a distance in metres
const distanceName = (meters: number): string => DISTANCES.find((d) => Math.abs(d.meters - meters) < 1)?.label ?? `${Math.round(meters)} m`;

// A time on a card or a feed line: "6.412" (no "s": the column says what it is)
export const slipTime = (s: number | null): string => (s === null ? "—" : s.toFixed(3));

// BEAT JAY'S BEST: accounts store no gender, so the button uses their name.
export const beatBestLabel = (name: string): string => `BEAT ${name.toUpperCase()}'S BEST`;

// The time-slip card's four numbers.
export const statsText = (stats: ProfileStats) => ({
  best: slipTime(stats.bestQuarterS),
  win: stats.winPct === null ? "—" : `${stats.winPct}%`,
  races: String(stats.races),
  streak: stats.streak ?? "—",
  streakTone: stats.streak?.startsWith("W") ? "win" : stats.streak?.startsWith("L") ? "loss" : "",
});

// YOU VS JAY "4–3"
export const headToHeadText = (h: HeadToHead): string => `${h.wins}–${h.losses}`;

// The race terms under a profile: "¼ mile · Sport · 100 CR each"
export const challengeTerms = (finishM: number, difficulty: string, stake: number): string => `${picksLine(finishM, difficulty, stake)} each`;

// FOR YOU: "¼ mile · Sport · 50 CR · 0:48 left"
export const challengeDetail = (c: Challenge, now: number): string =>
  `${picksLine(c.settings.finishM, c.settings.difficulty, c.settings.stake)} · ${mmss(c.expiresAt - now)} left`;

// "● 1,284 ONLINE"
export const onlineText = (n: number): string => `● ${n.toLocaleString("en-US")} ONLINE`;

// "412 RACES ON THE STRIP RIGHT NOW"
export const racesNowText = (n: number): string => `${n.toLocaleString("en-US")} ${n === 1 ? "RACE" : "RACES"} ON THE STRIP RIGHT NOW`;

// The coloured edge on an ON THE STRIP line: a win green, a record gold, going broke red.
export const stripTone = (event: FeedEvent): "win" | "record" | "broke" =>
  event.kind === "race" ? "win" : event.kind === "record" ? "record" : "broke";

// The small line under each ON THE STRIP headline.
export const stripDetail = (event: FeedEvent, now: number): string => {
  const ago = agoText(event.at, now);
  switch (event.kind) {
    case "race":
      return `${distanceName(event.finishM)} · ${slipTime(event.winnerS)} vs ${slipTime(event.loserS)} · ${ago}`;
    case "record":
      return `${slipTime(event.winnerS)} vs ${event.loser.name} · ${ago}`;
    case "broke":
      return `${event.lostInARow > 1 ? `Lost ${event.lostInARow} in a row` : "Out of credits"} · ${ago}`;
    default: {
      const unhandled: never = event; // a new kind of feed line won't compile until it's worded here
      return unhandled;
    }
  }
};

// The part of a record headline after the name: "set today's ½ mile record"
export const recordText = (finishM: number): string => `set today's ${distanceName(finishM)} record`;

// The error line under CHALLENGE.
export const challengeErrorText = (error: "offline" | "failed", name: string): string =>
  error === "offline" ? `${name} just went offline` : "Couldn't send the challenge. Try again.";
