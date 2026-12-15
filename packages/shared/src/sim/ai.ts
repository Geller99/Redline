import type { CarProfile } from "../cars/types";
import { LAUNCH_TARGET, activateNos, shiftUp, type Driver } from "./actions";
import type { CarState } from "./carState";
import { DIFFICULTIES, type Difficulty } from "./difficulty";
import { buildGearing } from "./gearing";
import { between, clamp } from "./math";

const REF_REDLINE_RPM = 7600;
const LATE_SHIFT_RPM: readonly [number, number] = [8, 130];
const LAUNCH_SPREAD = 0.22;
const LAUNCH_JITTER = 0.045;
const NOS_POINT_SHORT = 0.32; // fraction of the race distance
const NOS_POINT_LONG = 0.4; // half-mile races fire later
const NOS_SPREAD = 0.035;
const NOS_MAX_RPM_RATIO = 0.9; // won't fire NOS right at redline

// Every decision the AI will make, rolled once before the race.
export type AiPlan = {
  readonly shiftAtRpm: readonly number[]; // one target per shift
  readonly launchRatio: number; // fraction of redline it locks the launch at
  readonly nosAtM: number; // distance it fires NOS at
};

export const createAiDriver = (car: CarProfile, difficulty: Difficulty): Driver => ({
  car,
  gearing: buildGearing(car),
  skillScale: DIFFICULTIES[difficulty].skillScale,
  tracksWear: false,
  engineHealth: 100,
  tireHealth: 100,
});

export const createAiPlan = (
  rng: () => number,
  driver: Driver,
  difficulty: Difficulty,
  finishM: number,
): AiPlan => {
  const { car, gearing } = driver;
  const level = DIFFICULTIES[difficulty];
  const rpmScale = car.redlineRpm / REF_REDLINE_RPM;

  const shiftAtRpm = gearing.shiftWindowsRpm.map(() => {
    const late = rng() < level.lateChance;
    const errorRpm = late
      ? between(rng, ...LATE_SHIFT_RPM)
      : -between(rng, ...level.shiftErrorRpm);
    return car.redlineRpm + errorRpm * rpmScale;
  });

  const launchRatio = clamp(
    LAUNCH_TARGET[car.drivetrain]
      + between(rng, -LAUNCH_SPREAD, LAUNCH_SPREAD) * level.skillScale
      + between(rng, -LAUNCH_JITTER, LAUNCH_JITTER),
    0.2,
    1,
  );

  const nosPoint = finishM > 500 ? NOS_POINT_LONG : NOS_POINT_SHORT;
  const nosAtM = finishM * nosPoint + between(rng, -NOS_SPREAD, NOS_SPREAD) * finishM;

  return { shiftAtRpm, launchRatio, nosAtM };
};

// During the countdown: lock the launch exactly where the plan says.
export const aiLockLaunch = (state: CarState, driver: Driver, plan: AiPlan): CarState => {
  const rpm = plan.launchRatio * driver.car.redlineRpm;
  return { ...state, rpm, launch: { locked: true, rpm } };
};

// Every tick: shift when RPM reaches the target, fire NOS once past the NOS point.
export const aiTick = (state: CarState, driver: Driver, plan: AiPlan, nowS: number): CarState => {
  let s = state;

  const target = plan.shiftAtRpm[s.gear - 1];
  if (target !== undefined && s.shiftDelayS <= 0 && s.rpm >= target) {
    s = shiftUp(s, driver, nowS);
  }

  const nosReady = !s.nos.used && s.gear >= 3 && s.distanceM >= plan.nosAtM;
  if (nosReady && s.rpm < driver.car.redlineRpm * NOS_MAX_RPM_RATIO) {
    s = activateNos(s, driver);
  }

  return s;
};