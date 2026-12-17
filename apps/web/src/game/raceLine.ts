import { canRace, isSeriesOver, type Condition, type Series } from "@redline/shared";
import { approxPayout } from "./payoutText";
import { FORMAT_LABELS, type RaceConfig } from "./races";

// Where the player is: waiting on the line, mid-race, or looking at a result.
export type Phase = "line" | "racing" | "done";

// Everything the start line needs to know to describe itself.
export type LineState = {
  readonly config: RaceConfig;
  readonly condition: Condition;
  readonly credits: number;
  readonly running: Series | null;
  readonly phase: Phase;
  readonly daily: boolean; // today's daily is on the line: free, no wear, its own cars
  readonly offer: number | null; // estimated payout for these picks; null for practice and the daily
};

export const runningSeries = (series: Series | null): Series | null =>
  series && !isSeriesOver(series) ? series : null;

const score = (series: Series): string => `${series.wins}–${series.losses}`;

const seriesLabel = (series: Series): string => `${FORMAT_LABELS[series.format].toUpperCase()} · ${score(series)}`;

// Just the parts of LineState that decide whether a race can start. Pick<> keeps callers
// (like the phone pit sheet) from having to build the whole thing.
type StartCheck = Pick<LineState, "config" | "condition" | "credits" | "running" | "phase" | "daily">;

// Why a tap can't start a race right now, or null if it can.
export const blockerFor = ({ config, condition, credits, running, daily }: StartCheck): string | null => {
  if (daily) return null; // a fresh car and free entry: nothing can block it
  if (!canRace(condition)) return "SERVICE REQUIRED · REPAIR IN GARAGE";
  if (config.format !== "practice" && !running && credits < config.entry) return "NOT ENOUGH CREDITS";
  return null;
};

// What's at stake, said on the track itself so nobody bets with the panel hidden.
const stakesFor = ({ config, running, daily, offer }: LineState): string => {
  if (daily) return " · DAILY · UP TO 150 CR";
  if (running) return ` · ${seriesLabel(running)}`;
  if (offer === null) return ""; // practice: nothing at stake
  return ` · ${config.entry} CR TO WIN ${approxPayout(offer)} · ${FORMAT_LABELS[config.format].toUpperCase()}`;
};

// The big call-to-action on the track.
export const lineCueFor = (state: LineState): string => {
  if (state.daily && state.phase === "done") return "DAILY DONE · TAP TRACK TO CONTINUE";
  return blockerFor(state) ?? `${state.phase === "done" ? "TAP TRACK TO RACE AGAIN" : "TAP ANYWHERE TO START"}${stakesFor(state)}`;
};

// The small tag in the track's top-left corner.
export const tagFor = (running: Series | null, daily: boolean): string =>
  `OFFLINE · ${daily ? "DAILY" : running ? seriesLabel(running) : "PRACTICE"}`;

export const seriesWonNote = (series: Series, payout: number): string =>
  `SERIES WON · ${score(series)} · +${payout} CR`;

export const dailyNote = (reward: number, accuracy: number): string =>
  reward > 0
    ? `DAILY · +${reward} CR · ${Math.round(accuracy)}% accuracy`
    : `DAILY · already claimed today · ${Math.round(accuracy)}% accuracy`;