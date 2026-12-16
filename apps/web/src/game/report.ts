import type { LaunchResult, RaceRun, ShiftQuality, ShiftRecord } from "@redline/shared";

// One shift, as the report shows it.
export type ShiftLine = {
  readonly fromGear: number;
  readonly rpm: number;
  readonly offBy: number; // RPM away from redline: negative = early, positive = late
  readonly score: number;
  readonly quality: ShiftQuality;
};

// Everything the right panel shows after a finished race. Built from the run, nothing stored.
export type RaceReport = {
  readonly timeS: number;
  readonly rivalTimeS: number | null; // null if the rival never finished
  readonly won: boolean;
  readonly launch: LaunchResult | null; // null if you never launched (shouldn't happen at the finish)
  readonly shifts: readonly ShiftLine[];
  readonly perfectShifts: number;
  readonly accuracy: number | null; // mean shift score; null with no shifts
  readonly points: number; // every shift score plus the launch score
  readonly nosUsed: boolean;
  readonly peakHeat: number;
};

const isPerfect = (quality: ShiftQuality): boolean => quality === "pinpoint" || quality === "perfect";

const toLine = (shift: ShiftRecord, redlineRpm: number): ShiftLine => ({
  ...shift,
  offBy: Math.round(shift.rpm - redlineRpm),
});

const sum = (values: readonly number[]): number => values.reduce((total, v) => total + v, 0);

// Null when you didn't finish: no time, no report.
export const buildReport = (run: RaceRun, playerIndex: number): RaceReport | null => {
  const me = run.racers[playerIndex];
  const timeS = me?.state.finishTimeS ?? null;
  if (!me || timeS === null) return null;

  const rivalTimes = run.racers
    .filter((_, i) => i !== playerIndex)
    .map((r) => r.state.finishTimeS)
    .filter((t): t is number => t !== null);
  const rivalTimeS = rivalTimes.length > 0 ? Math.min(...rivalTimes) : null;

  const { state } = me;
  const scores = state.shifts.map((s) => s.score);
  const launchScore = state.launchResult?.score ?? 0;

  return {
    timeS,
    rivalTimeS,
    won: rivalTimeS === null || timeS < rivalTimeS,
    launch: state.launchResult,
    shifts: state.shifts.map((s) => toLine(s, me.racer.driver.car.redlineRpm)),
    perfectShifts: state.shifts.filter((s) => isPerfect(s.quality)).length,
    accuracy: scores.length > 0 ? sum(scores) / scores.length : null,
    points: Math.round(sum(scores) + launchScore),
    nosUsed: state.nos.used,
    peakHeat: Math.round(state.peakHeat),
  };
};