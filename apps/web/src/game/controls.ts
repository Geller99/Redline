import { OVERHEAT_HEAT, raceTimeS, type RaceRun } from "@redline/shared";

// What the DOM buttons need to show. Plain values, so two of them are easy to compare.
export type Controls = {
  readonly nosLabel: string;
  readonly nosEnabled: boolean;
  readonly nosFiring: boolean;
  readonly showDownshift: boolean;
};

export const NO_CONTROLS: Controls = {
  nosLabel: "NOS",
  nosEnabled: false,
  nosFiring: false,
  showDownshift: false,
};

export const controlsFor = (run: RaceRun, playerIndex: number): Controls => {
  const player = run.racers[playerIndex];
  if (!player) return NO_CONTROLS;
  const { state } = player;
  const racing = run.green && state.finishTimeS === null;
  const firing = state.nos.leftS > 0;
  return {
    nosLabel: firing ? `NOS ${state.nos.leftS.toFixed(1)}s` : state.nos.used ? "NOS EMPTY" : "NOS",
    nosEnabled: racing && state.gear >= 2 && !state.nos.used && state.heat < OVERHEAT_HEAT,
    nosFiring: firing,
    showDownshift: racing && state.gear > 1 && raceTimeS(run) < state.downshiftUntilS,
  };
};

export const sameControls = (a: Controls, b: Controls): boolean =>
  a.nosLabel === b.nosLabel &&
  a.nosEnabled === b.nosEnabled &&
  a.nosFiring === b.nosFiring &&
  a.showDownshift === b.showDownshift;