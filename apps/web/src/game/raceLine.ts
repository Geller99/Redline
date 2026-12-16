import { canRace, isSeriesOver, payoutFor, type Condition, type Series } from "@redline/shared";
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
};

export const runningSeries = (series: Series | null): Series | null =>
  series && !isSeriesOver(series) ? series : null;

const score = (series: Series): string => `${series.wins}–${series.losses}`;

const seriesLabel = (series: Series): string => `${FORMAT_LABELS[series.format].toUpperCase()} · ${score(series)}`;

// Why a tap can't start a race right now, or null if it can.
export const blockerFor = ({ config, condition, credits, running }: LineState): string | null => {
  if (!canRace(condition)) return "SERVICE REQUIRED · REPAIR IN GARAGE";
  if (config.format !== "practice" && !running && credits < config.entry) return "NOT ENOUGH CREDITS";
  return null;
};

// What's at stake, said on the track itself so nobody bets with the panel hidden.
const stakesFor = ({ config, running }: LineState): string => {
  if (running) return ` · ${seriesLabel(running)}`;
  if (config.format === "practice") return "";
  const payout = payoutFor(config.entry, config.difficulty);
  return ` · ${config.entry} CR TO WIN ${payout} · ${FORMAT_LABELS[config.format].toUpperCase()}`;
};

// The big call-to-action on the track.
export const lineCueFor = (state: LineState): string =>
  blockerFor(state) ?? `TAP TRACK TO ${state.phase === "done" ? "RACE AGAIN" : "START"}${stakesFor(state)}`;

// The small tag in the track's top-left corner.
export const tagFor = (running: Series | null): string =>
  `OFFLINE · ${running ? seriesLabel(running) : "PRACTICE"}`;

export const seriesWonNote = (series: Series, payout: number): string =>
  `SERIES WON · ${score(series)} · +${payout} CR`;