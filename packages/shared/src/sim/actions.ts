import type { CarProfile, Drivetrain } from "../cars/types";
import { IDLE_RPM, type CarState, type LaunchQuality, type ShiftQuality } from "./carState";
import { type Gearing, rpmAtSpeed } from "./gearing";
import { COUNTDOWN_SECONDS } from "./inputs";
import { clamp } from "./math";

// Everything about one car's setup that its actions depend on.
export type Driver = {
  readonly car: CarProfile;
  readonly gearing: Gearing;
  readonly skillScale: number; // difficulty: 1 = Street, 0.52 = Underground (narrower windows)
  readonly tracksWear: boolean; // false for the AI and the daily challenge
  readonly engineHealth: number; // NEW: 0–100 at the start of the race
  readonly tireHealth: number; // 0–100 at the start of the race
};

export const NOS_DURATION_S = 2.8;
export const OVERHEAT_HEAT = 78; // NEW: replaces NOS_MAX_HEAT
const LAUNCH_REV_RAMP_S = 2.8;
const UNLOCKED_LAUNCH_RATIO = 0.13; // never locked = launching barely off idle
const SHIFT_TIME_TO_DELAY = 0.11; // a 0.5s manual gives V19's 0.055s base delay
const MISSED_SHIFT_DELAY_S = 0.95;
const DOWNSHIFT_WINDOW_S = 1.05;
const DOWNSHIFT_DELAY_S = 0.13;
const REF_REDLINE_RPM = 7600;

export const LAUNCH_TARGET: Record<Drivetrain, number> = { AWD: 0.69, FWD: 0.51, RWD: 0.57 };
export const LAUNCH_BAND: Record<Drivetrain, number> = { AWD: 0.12, FWD: 0.095, RWD: 0.09 };
const SPIN_FACTOR: Record<Drivetrain, number> = { RWD: 1, FWD: 0.75, AWD: 0.38 };

// ── Launch ──────────────────────────────────────────────

// RPM the engine has revved to at time t during the countdown (t is negative).
export const launchRpmAt = (car: CarProfile, t: number): number => {
  const ramp = clamp((COUNTDOWN_SECONDS + t) / LAUNCH_REV_RAMP_S, 0, 1);
  return IDLE_RPM + ramp * (car.revLimiterRpm - IDLE_RPM);
};

export const lockLaunch = (state: CarState, driver: Driver, t: number): CarState => {
  if (state.launch.locked) return state;
  const rpm = launchRpmAt(driver.car, t);
  return { ...state, rpm, launch: { locked: true, rpm } };
};

// Runs once, at the green light: turns the locked RPM into a launch result.
export const resolveLaunch = (state: CarState, driver: Driver): CarState => {
  const { car } = driver;
  const target = LAUNCH_TARGET[car.drivetrain];
  const band = LAUNCH_BAND[car.drivetrain] * driver.skillScale;
  const ratio = state.launch.locked ? state.launch.rpm / car.redlineRpm : UNLOCKED_LAUNCH_RATIO;
  const err = ratio - target;
  const good = Math.abs(err) <= band;

  const score = Math.round(
    good ? 100 - (10 * Math.abs(err)) / band : clamp(90 - (Math.abs(err) - band) * 230, 0, 89),
  );
  const quality: LaunchQuality = good ? "perfect" : err > 0 ? "wheelspin" : "bogged";

  let spinS = 0;
  let bogS = 0;
  let engineWear = state.wear.engine;

  if (err > band) {
    const tirePenalty = driver.tracksWear ? 1 + Math.max(0, 75 - driver.tireHealth) / 55 : 1;
    spinS = clamp((err - band) * 4.4 * SPIN_FACTOR[car.drivetrain] * tirePenalty, 0.1, 2);
    if (driver.tracksWear) engineWear += spinS * 0.7;
  } else if (err < -band) {
    bogS = clamp((-err - band) * 2.6, 0, 1.05);
  }

  // Bald tires spin even on a perfect launch.
  if (driver.tracksWear && good && driver.tireHealth < 45) {
    const grip = car.drivetrain === "RWD" ? 0.8 : 0.35;
    spinS = Math.max(spinS, ((45 - driver.tireHealth) / 45) * grip);
  }

  const speedMps = good ? 1.3 : 0;
  return {
    ...state,
    launchResult: { quality, score },
    wheelspin: { leftS: spinS, maxS: spinS },
    bogS,
    speedMps,
    boost: good ? 0.5 : 0,
    rpm: rpmAtSpeed(car, driver.gearing, 1, speedMps),
    wear: { ...state.wear, engine: engineWear },
  };
};

// ── Shifting ────────────────────────────────────────────

export const shiftUp = (state: CarState, driver: Driver, nowS: number): CarState => {
  const { car, gearing } = driver;
  if (state.shiftDelayS > 0 || state.finishTimeS !== null || state.gear >= gearing.gears.length) {
    return state;
  }
  const baseWindow = gearing.shiftWindowsRpm[state.gear - 1];
  if (baseWindow === undefined) return state;

  const redline = car.redlineRpm;
  const { rpm } = state;
  const window = baseWindow * driver.skillScale;
  const below = redline - rpm; // positive = early, negative = past redline

  const inWindow = rpm >= redline - window && rpm <= redline;
  const nearWindow = below >= 0 && rpm >= redline - window - redline * 0.045;

  const score = inWindow
    ? 100 - (10 * below) / window
    : below >= 0
      ? clamp(90 - ((below - window) / redline) * 400, 0, 90)
      : clamp(52 + ((below * REF_REDLINE_RPM) / redline) * 0.19, 0, 52);

  const quality: ShiftQuality =
    inWindow && score >= 99 ? "pinpoint"
    : inWindow ? "perfect"
    : nearWindow ? "good"
    : rpm < redline ? "early"
    : "late";

  const overRev = rpm > redline
    ? 1.4 + (2 * (rpm - redline)) / (car.revLimiterRpm - redline)
    : 0;
  const gear = state.gear + 1;

  return {
    ...state,
    gear,
    rpm: rpmAtSpeed(car, gearing, gear, state.speedMps),
    shiftDelayS: car.transmission.shiftTimeSeconds * SHIFT_TIME_TO_DELAY
      + (1 - score / 100) * MISSED_SHIFT_DELAY_S,
    boost: score / 100,
    downshiftUntilS: rpm < redline - window ? nowS + DOWNSHIFT_WINDOW_S : 0,
    wear: driver.tracksWear ? { ...state.wear, engine: state.wear.engine + overRev } : state.wear,
    shifts: [...state.shifts, { fromGear: state.gear, rpm: Math.round(rpm), score, quality }],
  };
};

// Takes back an early shift, if it's quick enough and the lower gear won't over-rev.
export const downshift = (state: CarState, driver: Driver, nowS: number): CarState => {
  const { car, gearing } = driver;
  if (state.finishTimeS !== null || state.gear <= 1 || nowS >= state.downshiftUntilS) return state;

  const gear = state.gear - 1;
  const rpm = rpmAtSpeed(car, gearing, gear, state.speedMps);
  if (rpm > car.redlineRpm) return state;

  return {
    ...state,
    gear,
    rpm: clamp(rpm, IDLE_RPM, car.revLimiterRpm),
    shiftDelayS: DOWNSHIFT_DELAY_S,
    boost: 0,
    downshiftUntilS: 0,
    wear: driver.tracksWear ? { ...state.wear, engine: state.wear.engine + 0.9 } : state.wear,
  };
};

// ── Nitrous ─────────────────────────────────────────────

export const activateNos = (state: CarState, driver: Driver): CarState => {
  if (state.finishTimeS !== null || state.nos.used || state.gear < 2 || state.heat >= OVERHEAT_HEAT) {
    return state;
  }
  // NOS in 2nd on a RWD car breaks the rear tires loose.
  const spins = state.gear === 2 && driver.car.drivetrain === "RWD";
  const leftS = spins ? Math.max(state.wheelspin.leftS, 0.48) : state.wheelspin.leftS;

  return {
    ...state,
    nos: { leftS: NOS_DURATION_S, used: true },
    wheelspin: { leftS, maxS: Math.max(state.wheelspin.maxS, leftS) },
    wear: driver.tracksWear ? { ...state.wear, engine: state.wear.engine + 1.5 } : state.wear,
  };
};