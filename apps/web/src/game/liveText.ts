import { potFor, roster, type CloseReason, type LiveResult, type RoomNotice, type RoomSettings, type Service } from "@redline/shared";
import type { LiveError } from "../hooks/useLiveRoom";
import type { Verdict } from "./effects";
import type { FeedEntry } from "./feed";
import { DIFFICULTY_OPTIONS, DISTANCES } from "./races";

// Words for live rooms.

const distanceLabel = (meters: number): string => DISTANCES.find((d) => d.meters === meters)?.label ?? `${Math.round(meters)} m`;
const difficultyLabel = (value: string): string => DIFFICULTY_OPTIONS.find((d) => d.value === value)?.label ?? value;
export const TIER_NAMES = { street: "Street", sport: "Sport", elite: "Elite" } as const;

// "¼ mile · Sport · Sport cars · 100 CR each"
export const termsLine = (s: RoomSettings): string =>
  `${distanceLabel(s.finishM)} · ${difficultyLabel(s.difficulty)} · ${TIER_NAMES[s.tier]} cars · ${s.stake} CR each`;

// "¼ mile · Sport · 100 CR": the creator's picks, on CREATE ROOM
export const picksLine = (finishM: number, difficulty: string, stake: number): string =>
  `${distanceLabel(finishM)} · ${difficultyLabel(difficulty)} · ${stake} CR`;

// "¼ mile · Sport · 100 CR each · pot 190": the live sheet's line above RACE A FRIEND
export const rulesLine = (finishM: number, difficulty: string, stake: number): string =>
  `${picksLine(finishM, difficulty, stake)} each · pot ${potFor(stake)}`;

export const carName = (carId: string): string => roster.find((c) => c.id === carId)?.displayName ?? carId;

export const liveErrorText = (error: LiveError): string => {
  switch (error) {
    case "no_room":
    case "not_found":
      return "No room with that code. Check the digits with your friend.";
    case "room_full":
      return "That room already has two drivers.";
    case "wrong_tier":
      return "That car isn't in this room's tier.";
    case "cant_afford":
      return "Not enough live credits for this room's stake.";
    case "car_broken":
      return "That car needs repairs before it can race.";
    case "car_locked":
      return "One car change per pit stop. Race to change again.";
    case "network":
      return "Couldn't reach the server. Check your connection.";
    case "bad_message":
    case "not_now":
      return "Something went out of sync. Try again.";
  }
};

// ── Notices: shown in the banner over the track and kept in the trackside feed ──

// What each pit job is called once it's done.
const SERVICE_DONE: Record<Service, string> = {
  rebuild: "engine rebuilt",
  patch: "engine patched",
  newTires: "new tires",
  usedTires: "used tires",
};

// One line per thing that happened in the room. rival: the other driver's name, for your own changes.
export const noticeEntry = (notice: RoomNotice, rival: string): FeedEntry => {
  switch (notice.kind) {
    case "left":
      return {
        title: `${notice.name} left the room${notice.paid > 0 ? ` · +${notice.paid} CR` : ""}`,
        detail: notice.roomClosed ? "Room closed · back to the live panel" : "Share the link or leave · room closes in 1:30",
        tone: "warn",
      };
    case "joined":
      return { title: `${notice.name} joined the room`, detail: "Race starts when you're both ready", tone: "good" };
    case "switched": {
      const tier = notice.tier ? `Room is now ${TIER_NAMES[notice.tier].toLowerCase()}` : null;
      if (notice.byYou) {
        return { title: `You switched to ${carName(notice.carId)}`, detail: tier ? `${tier} · ${rival} was told` : `${rival} was told`, tone: "rival" };
      }
      const moved = notice.yourCarId ? ` · you're in the ${carName(notice.yourCarId)}` : "";
      return { title: `${notice.name} switched to ${carName(notice.carId)}`, detail: tier ? `${tier}${moved}` : "Rematch offers reset", tone: "rival" };
    }
    case "pitted":
      return notice.byYou
        ? { title: `Pit stop · ${SERVICE_DONE[notice.service]}`, detail: "Paid from your live wallet" }
        : { title: `${notice.name} pitted · ${SERVICE_DONE[notice.service]}`, detail: "Rematch offers reset", tone: "rival" };
  }
};

export const CLOSED_ENTRY: Record<Exclude<CloseReason, "host_left">, FeedEntry> = {
  expired: { title: "Room closed", detail: "Nobody joined in time", tone: "warn" },
  no_rematch: { title: "Room closed", detail: "No rematch in time · back to the live panel", tone: "warn" },
  replaced: { title: "Opened in another tab", detail: "This tab left the room", tone: "warn" },
};

export const LOST_ENTRY: FeedEntry = { title: "Lost connection to the room", detail: "Back to the live panel", tone: "bad" };

// "Kohl wants a rematch": banner and trackside line when the other driver offers one.
export const rematchEntry = (name: string): FeedEntry => ({ title: `${name} wants a rematch`, detail: "Accept or decline on the result card", tone: "good" });

// "PIT LANE · 1,190 CR" and friends: credits with a thousands comma.
export const credits = (n: number): string => `${n.toLocaleString("en-US")} CR`;

// A countdown as m:ss ("0:58", "9:41"). Rounds up, so it reads 0:01 until the very end.
export const mmss = (ms: number): string => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

// ── A live result in words ──

export type ResultWords = {
  readonly title: string; // VICTORY · DEFEAT · NO FINISH
  readonly won: boolean;
  readonly line: string; // "Won by 3.4 m · 7.452 s"
  readonly money: string; // "+190 CR" · "−100 CR" · "±0 CR"
};

export const resultWords = (result: LiveResult, seat: number, rival: string, stake: number): ResultWords => {
  const won = result.winner === seat;
  const mine = result.timesS[seat];
  const time = mine == null ? "DNF" : `${mine.toFixed(3)} s`;
  if (result.winner === null) return { title: "NO FINISH", won: false, line: "Nobody finished · stakes returned", money: "±0 CR" };
  const line = result.forfeit
    ? won ? `${rival} left mid-race · you win` : "You left mid-race · forfeit"
    : `${won ? "Won" : "Lost"} by ${result.marginM.toFixed(1)} m · ${time}`;
  return { title: won ? "VICTORY" : "DEFEAT", won, line, money: won ? `+${result.paid} CR` : `−${stake} CR` };
};

// The referee's verdict over the track: "VICTORY" / "WON BY 3.4 m · 7.452s".
export const verdictFor = (result: LiveResult, seat: number, rival: string): Verdict => {
  if (result.winner === null) return { title: "NO FINISH", detail: "STAKES RETURNED", won: false };
  const won = result.winner === seat;
  const mine = result.timesS[seat];
  const detail = result.forfeit
    ? `${rival.toUpperCase()} LEFT · WIN BY FORFEIT`
    : `${won ? "WON" : "LOST"} BY ${result.marginM.toFixed(1)} m${mine == null ? "" : ` · ${mine.toFixed(3)}s`}`;
  return { title: won ? "VICTORY" : "DEFEAT", detail, won };
};