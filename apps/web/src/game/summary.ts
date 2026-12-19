import type { InputLog, RaceRun, Wear } from "@redline/shared";
import { buildReport, type RaceReport } from "./report";

// What the rest of the app needs to know about a race that ended or was abandoned.
export type RaceSummary = {
  readonly started: boolean; // false if it never got past the countdown
  readonly won: boolean;
  readonly wear: Wear; // driving wear only; the bank adds the per-race toll
  readonly finishM: number;
  readonly heat: number; // engine temp when it ended, 0–100, for the garage gauge
  readonly report: RaceReport | null; // null if you didn't finish (an abandoned race)
  readonly taps: InputLog; // every tap you made: a Beat My Run race sends them for the server to replay
};

export const summarize = (run: RaceRun, playerIndex: number): RaceSummary => {
  const me = run.racers[playerIndex];
  const mine = me?.state.finishTimeS ?? Infinity;
  const theirs = Math.min(
    ...run.racers.filter((_, i) => i !== playerIndex).map((r) => r.state.finishTimeS ?? Infinity),
  );
  return {
    started: run.green,
    won: mine < theirs,
    wear: me?.state.wear ?? { engine: 0, tires: 0 },
    finishM: run.setup.finishM,
    heat: me?.state.heat ?? 0,
    report: buildReport(run, playerIndex),
    taps: [...(me?.inputs ?? [])],
  };
};