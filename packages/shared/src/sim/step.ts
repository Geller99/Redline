import { OVERHEAT_HEAT, type Driver } from "./actions";
import { COOL_HEAT, IDLE_RPM, type CarState } from "./carState";
import { gearAt, rpmAtSpeed } from "./gearing";
import { clamp } from "./math";

// One tick of the simulation. Fixed, never derived from real time: that's what makes races replayable.
export const STEP_S = 1 / 480;

const MAX_HEAT = 100;

export const stepCar = (
  state: CarState,
  driver: Driver,
  dt: number,
  nowS: number, // race time at the end of this tick
  finishM: number,
): CarState => {
  // Past the line: just keep rolling.
  if (state.finishTimeS !== null) {
    return { ...state, distanceM: state.distanceM + state.speedMps * dt };
  }

  const { car, gearing } = driver;
  const redline = car.redlineRpm;
  const limiter = car.revLimiterRpm;
  const gearIndex = state.gear - 1;
  const gear = gearAt(gearing, state.gear);
  const isTopGear = state.gear === gearing.gears.length;
  const boosting = state.nos.leftS > 0;
  const redlining = state.rpm > redline;

  // ── Heat ──
  const heatRate = boosting ? 17 + (redlining ? 34 : 0) : redlining && !isTopGear ? 9 : -11;
  const heat = clamp(state.heat + dt * heatRate, COOL_HEAT, MAX_HEAT);

  // ── Wear ──
  let engineWear = state.wear.engine;
  let tireWear = state.wear.tires;
  if (driver.tracksWear) {
    if (state.wheelspin.leftS > 0) tireWear += dt * 3.5;
    if (boosting) {
      tireWear += dt * 0.35;
      engineWear += dt * (0.55 + (redlining ? 3 : 0));
    }
    if (heat >= OVERHEAT_HEAT) engineWear += dt * (1.2 + (heat - OVERHEAT_HEAT) * 0.065);
    if (redlining && !isTopGear && state.shiftDelayS <= 0) {
      engineWear += dt * 3.5 * ((state.rpm - redline) / (limiter - redline));
    }
  }

  // ── Grip ──
  const spin = state.wheelspin;
  let traction = spin.leftS > 0 ? clamp(1 - (0.72 * spin.leftS) / Math.max(0.01, spin.maxS), 0.25, 1) : 1;
  if (driver.tracksWear && gearIndex < 3) {
    const tires = driver.tireHealth - tireWear;
    traction *= 1 - 0.28 * clamp((75 - tires) / 75, 0, 1);
  }
  const bogFactor = state.bogS > 0 ? 0.43 : 1;

  // ── Speed ──
  let speed = state.speedMps;
  let shiftDelayS = state.shiftDelayS;

  if (shiftDelayS > 0) {
    // Mid-shift: no drive, the car coasts and loses a little speed.
    shiftDelayS = Math.max(0, shiftDelayS - dt);
    speed = Math.max(0, speed - 0.65 * dt);
  } else {
    const engine = driver.engineHealth - engineWear;
    const condition = driver.tracksWear ? 1 - 0.23 * clamp((75 - engine) / 75, 0, 1) : 1;
    const hot = 1 - 0.3 * clamp((heat - 65) / 35, 0, 1);
    const lowRpm = state.rpm < 3200 ? 0.82 : 1;

    let power =
      (gear.accel * condition * lowRpm
        - 0.00055 * speed * speed
        + state.boost * 2.6
        + (boosting ? 8.5 : 0))
      * traction * bogFactor * hot;

    // Low gears lose power near redline: the cue to shift.
    if (gearIndex < 3 && state.rpm > redline * 0.86) {
      const taper = clamp((state.rpm / redline - 0.86) / 0.1, 0, 1);
      power *= 1 - taper * (gearIndex === 0 ? 0.66 : gearIndex === 1 ? 0.6 : 0.42);
    }

    const ceiling = gear.topSpeedMps * (boosting && isTopGear ? 1.15 : 1);
    speed = speed > ceiling
      ? Math.max(ceiling, speed - dt * 6)
      : Math.min(ceiling, Math.max(0, speed + Math.max(0, power) * dt));
  }

  // ── Engine speed ──
  const spinLeft = Math.max(0, spin.leftS - dt);
  const slip = spinLeft > 0
    ? Math.min(redline * 0.33, (spinLeft / Math.max(spin.maxS, 0.01)) * redline * 0.33)
    : 0;
  const rpm = clamp(rpmAtSpeed(car, gearing, state.gear, speed) + slip, IDLE_RPM, limiter);

  // ── Distance + finish ──
  const distanceM = state.distanceM + speed * dt;
  const crossed = distanceM >= finishM;
  // Interpolate inside the tick so the time is exact, not rounded to 1/480s.
  const finishTimeS = crossed
    ? nowS - dt + (dt * (finishM - state.distanceM)) / (distanceM - state.distanceM)
    : null;

  return {
    ...state,
    distanceM,
    speedMps: speed,
    rpm,
    shiftDelayS,
    finishTimeS,
    heat,
    peakHeat: Math.max(state.peakHeat, heat),
    wheelspin: { leftS: spinLeft, maxS: spin.maxS },
    bogS: Math.max(0, state.bogS - dt),
    boost: state.boost * Math.exp(-dt * 5),
    nos: { ...state.nos, leftS: Math.max(0, state.nos.leftS - dt) },
    wear: { engine: engineWear, tires: tireWear },
  };
};