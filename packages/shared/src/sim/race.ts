import { activateNos, downshift, lockLaunch, resolveLaunch, shiftUp, type Driver } from "./actions";
import { aiLockLaunch, aiTick, createAiPlan, type AiPlan } from "./ai";
import { createInitialState, type CarState } from "./carState";
import type { Difficulty } from "./difficulty";
import { COUNTDOWN_SECONDS, isValidLog, type InputLog, type RaceInput } from "./inputs";
import { createRng } from "./rng";
import { STEP_S, stepCar } from "./step";

export const MAX_RACE_S = 60;

export type Racer =
  | { readonly kind: "human"; readonly driver: Driver; readonly inputs: InputLog }
  | { readonly kind: "ai"; readonly driver: Driver; readonly difficulty: Difficulty };

export type RaceSetup = {
  readonly seed: string;
  readonly finishM: number;
  readonly racers: readonly Racer[];
};

export type RacerResult = {
  readonly finishTimeS: number | null;
  readonly final: CarState;
};

export type RaceResult = {
  readonly racers: readonly RacerResult[];
  readonly winner: number | null; // index into racers; null if nobody finished
};

export type RunningRacer = {
  readonly racer: Racer;
  readonly plan: AiPlan | null;
  readonly inputs: RaceInput[];
  nextInput: number;
  state: CarState;
};

export type RaceRun = {
  readonly setup: RaceSetup;
  readonly racers: RunningRacer[];
  tick: number;
  green: boolean;
};

export const raceTimeS = (run: RaceRun): number => run.tick * STEP_S;

export const isRaceOver = (run: RaceRun): boolean =>
  run.racers.every((r) => r.state.finishTimeS !== null) || raceTimeS(run) >= MAX_RACE_S;

const applyInput = (state: CarState, driver: Driver, input: RaceInput, nowS: number): CarState => {
  switch (input.type) {
    case "launch":
      return lockLaunch(state, driver, input.t);
    case "shift":
      return shiftUp(state, driver, nowS);
    case "nos":
      return activateNos(state, driver);
    case "downshift":
      return downshift(state, driver, nowS);
  }
};

export const startRace = (setup: RaceSetup): RaceRun => {
  const rng = createRng(setup.seed);

  const racers = setup.racers.map((racer): RunningRacer => {
    const { driver } = racer;
    const state = createInitialState(driver.car);

    if (racer.kind === "ai") {
      const plan = createAiPlan(rng, driver, racer.difficulty, setup.finishM);
      return { racer, plan, inputs: [], nextInput: 0, state: aiLockLaunch(state, driver, plan) };
    }

    if (!isValidLog(racer.inputs)) throw new Error("Invalid input log");
    return { racer, plan: null, inputs: [...racer.inputs], nextInput: 0, state };
  });

  return { setup, racers, tick: -Math.round(COUNTDOWN_SECONDS / STEP_S), green: false };
};

// Live play: add a player's input as it happens. Refuses anything that would break the log.
export const addInput = (run: RaceRun, racerIndex: number, input: RaceInput): boolean => {
  const r = run.racers[racerIndex];
  if (!r || r.racer.kind !== "human") return false;
  if (input.t < raceTimeS(run)) return false; // can't change what already happened
  if (!isValidLog([...r.inputs, input])) return false;
  r.inputs.push(input);
  return true;
};

export const advanceRace = (run: RaceRun, untilS: number): void => {
  while (!isRaceOver(run) && (run.tick + 1) * STEP_S <= untilS) {
    run.tick++;
    const nowS = raceTimeS(run);

    // Green light: every launch is decided at once.
    if (!run.green && nowS > 0) {
      run.green = true;
      for (const r of run.racers) r.state = resolveLaunch(r.state, r.racer.driver);
    }

    for (const r of run.racers) {
      const { driver } = r.racer;

      let input = r.inputs[r.nextInput];
      while (input && input.t < nowS) {
        r.state = applyInput(r.state, driver, input, nowS);
        r.nextInput++;
        input = r.inputs[r.nextInput];
      }

      if (!run.green) continue; // countdown: nobody moves yet
      if (r.plan) r.state = aiTick(r.state, driver, r.plan, nowS);
      r.state = stepCar(r.state, driver, STEP_S, nowS, run.setup.finishM);
    }
  }
};

export const raceResult = (run: RaceRun): RaceResult => {
  const racers = run.racers.map((r) => ({ finishTimeS: r.state.finishTimeS, final: r.state }));
  let winner: number | null = null;
  let best = Infinity;
  for (const [i, { finishTimeS }] of racers.entries()) {
    if (finishTimeS !== null && finishTimeS < best) {
      winner = i;
      best = finishTimeS;
    }
  }
  return { racers, winner };
};

export const simulateRace = (setup: RaceSetup): RaceResult => {
  const run = startRace(setup);
  advanceRace(run, MAX_RACE_S);
  return raceResult(run);
};