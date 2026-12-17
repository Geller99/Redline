import { addInput, advanceRace, isValidLog, startRace, type RaceInput, type RaceRun, type Racer } from "@redline/shared";

// The opponent's taps go into the running race. On time (still ahead of the sim): straight in.
// Late (the sim already passed that moment): rollback. Rebuild the race from the start with the tap
// where it belongs and replay up to now. The sim is deterministic, so the replay is exact, and a whole
// race replays in about 1 ms. Returns the run to keep using: the same one, or the rebuilt one.
export const withRemoteTaps = (run: RaceRun, racerIndex: number, taps: readonly RaceInput[], nowS: number): RaceRun => {
  const late = taps.filter((tap) => !addInput(run, racerIndex, tap)); // addInput refuses taps from the past
  if (late.length === 0) return run;

  const racers = run.racers.map((r, i): Racer => {
    if (r.racer.kind !== "human") return r.racer;
    const inputs = i === racerIndex ? [...r.inputs, ...late].sort((a, b) => a.t - b.t) : [...r.inputs];
    return { ...r.racer, inputs };
  });
  if (!racers.every((r) => r.kind !== "human" || isValidLog(r.inputs))) return run; // a tap that can't fit: skip it

  const rebuilt = startRace({ ...run.setup, racers });
  advanceRace(rebuilt, nowS);
  return rebuilt;
};