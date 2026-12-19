// The FEED tab's ON THE STRIP list and its two counters: "● 1,284 ONLINE" and "412 RACES ON THE STRIP RIGHT NOW".
// (FOR YOU arrives on the hub socket instead: see social/player.) The server reads rows, these rules turn them into events.
// GET /api/feed → Feed
import { parseRank, type Rank } from "../ranks/ranks";

export const STRIP_LIMIT = 10; // ON THE STRIP shows the newest 10 events
export const FEED_ROWS = 10; // the FEED tab shows 10 rows in all: FOR YOU first (up to FOR_YOU_SHOWN), then the strip
export const FOR_YOU_SHOWN = 5;
export const STRIP_LINE_AFTER = 2; // the "races right now" line sits under the second event, like the design
export const RACES_NOW_MS = 10 * 60_000; // "right now" = live races that finished in the last 10 minutes
export const BROKE_LOOKBACK = 20; // "Lost 6 in a row" looks back this many races at most

// Online: each hub refreshes its driver's row while a socket is open. A row that stops being refreshed
// (a crash, a deploy that dropped the socket) stops counting on its own.
export const ONLINE_BEAT_MS = 5 * 60_000;
export const ONLINE_STALE_MS = 15 * 60_000;

// A driver as a feed line shows them. crew: the crew tag ("ONE_CHANCE") for house drivers (P7), else null.
// id null: the account was deleted (the race stays, the name doesn't link anywhere).
export type FeedDriver = {
  readonly id: string | null;
  readonly name: string;
  readonly crew: string | null;
  readonly rank?: Rank; // RANKINGS rows carry it: the badge beside the name
};

// "Viper beat Ghost · ¼ mile · 5.402 vs 5.511" or, when it was the quickest time of the day at that
// distance so far, "Phantom set today's ½ mile record · 11.204 vs Kay".
export type RaceEvent = {
  readonly kind: "race" | "record";
  readonly id: string; // the race id: P6 replays it
  readonly at: number; // when it finished (ms)
  readonly finishM: number;
  readonly winner: FeedDriver;
  readonly loser: FeedDriver;
  readonly winnerS: number | null; // null: won on a forfeit, no time
  readonly loserS: number | null;
};

// "Midnight just went broke · Lost 6 in a row": the server had to top them back up.
export type BrokeEvent = {
  readonly kind: "broke";
  readonly id: string;
  readonly at: number;
  readonly driver: FeedDriver;
  readonly lostInARow: number; // 0: broke some other way (repairs)
};

export type FeedEvent = RaceEvent | BrokeEvent;

export type Feed = {
  readonly online: number; // drivers with the game open right now (you included)
  readonly racesNow: number; // live races in the last RACES_NOW_MS
  readonly strip: readonly FeedEvent[]; // newest first
};

// ── The rules ──

// Today starts at midnight UTC for everyone: records and rankings reset then.
export const utcDayStart = (now: number): number => {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

// One saved race as the server reads it. bestBeforeS: the quickest winning time at this distance
// today, from races that finished before this one (null: it was the first).
export type StripRace = {
  readonly id: string;
  readonly endedAt: number;
  readonly finishM: number;
  readonly winner: FeedDriver;
  readonly loser: FeedDriver;
  readonly winnerS: number | null;
  readonly loserS: number | null;
  readonly bestBeforeS: number | null;
};

// A record needs a time, today, quicker than every earlier time today at that distance.
export const isDayRecord = (race: StripRace, dayStart: number): boolean =>
  race.endedAt >= dayStart && race.winnerS !== null && (race.bestBeforeS === null || race.winnerS < race.bestBeforeS);

export const raceEvent = (race: StripRace, dayStart: number): RaceEvent => ({
  kind: isDayRecord(race, dayStart) ? "record" : "race",
  id: race.id,
  at: race.endedAt,
  finishM: race.finishM,
  winner: race.winner,
  loser: race.loser,
  winnerS: race.winnerS,
  loserS: race.loserS,
});

// Results newest first → how many losses in a row they end on.
export const lossesInARow = (wonNewestFirst: readonly boolean[]): number => {
  const firstWin = wonNewestFirst.indexOf(true);
  return firstWin === -1 ? wonNewestFirst.length : firstWin;
};

// Races and broke lines in one list, newest first, at most STRIP_LIMIT.
export const mergeStrip = (races: readonly RaceEvent[], broke: readonly BrokeEvent[]): readonly FeedEvent[] =>
  [...races, ...broke].sort((a, b) => b.at - a.at).slice(0, STRIP_LIMIT);

// "2m ago" on each line.
export const agoText = (at: number, now: number): string => {
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`;
};

// ── Checking what crosses the boundary ──

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;
const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const timeOrNull = (v: unknown): number | null | undefined => (v === null ? null : isNum(v) && v > 0 ? v : undefined);

export const parseFeedDriver = (v: unknown): FeedDriver | null => {
  if (!isRecord(v) || typeof v.name !== "string") return null;
  const id = v.id === null || typeof v.id === "string" ? v.id : undefined;
  const crew = v.crew === null || typeof v.crew === "string" ? v.crew : undefined;
  const rank = parseRank(v.rank);
  return id === undefined || crew === undefined ? null : { id, name: v.name, crew, ...(rank && { rank }) };
};

const parseEvent = (v: unknown): FeedEvent | null => {
  if (!isRecord(v) || typeof v.id !== "string" || !isNum(v.at)) return null;
  if (v.kind === "broke") {
    const driver = parseFeedDriver(v.driver);
    return driver && isCount(v.lostInARow) ? { kind: "broke", id: v.id, at: v.at, driver, lostInARow: v.lostInARow } : null;
  }
  if (v.kind !== "race" && v.kind !== "record") return null;
  const winner = parseFeedDriver(v.winner);
  const loser = parseFeedDriver(v.loser);
  const winnerS = timeOrNull(v.winnerS);
  const loserS = timeOrNull(v.loserS);
  if (!winner || !loser || !isNum(v.finishM) || winnerS === undefined || loserS === undefined) return null;
  return { kind: v.kind, id: v.id, at: v.at, finishM: v.finishM, winner, loser, winnerS, loserS };
};

// Server → browser, rebuilt field by field. One bad event spoils the whole answer (it's our own server).
export const parseFeed = (body: unknown): Feed | null => {
  if (!isRecord(body) || !isCount(body.online) || !isCount(body.racesNow) || !Array.isArray(body.strip)) return null;
  const strip = body.strip.map(parseEvent);
  return strip.every((e): e is FeedEvent => e !== null) ? { online: body.online, racesNow: body.racesNow, strip } : null;
};
