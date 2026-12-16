import { launchRpmAt, raceTimeS, type RaceRun } from "@redline/shared";
import type { RunningRacer } from "./draw/primitives";

// The RPM to show and hear. Before the light, the engine revs up until the launch lock, then holds.
export const displayRpm = (r: RunningRacer, run: RaceRun): number => {
  if (run.green) return r.state.rpm;
  const revving = launchRpmAt(r.racer.driver.car, raceTimeS(run));
  return r.state.launch.locked ? Math.min(revving, r.state.launch.rpm) : revving;
};