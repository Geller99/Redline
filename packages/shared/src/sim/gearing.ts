// packages/shared/src/sim/gearing.ts

import type { CarProfile, Tier } from "../cars/types";
import { IDLE_RPM } from "./carState";

// V19's 6-speed curve: the reference shape every gearbox is stretched to fit.
const REF_TOP_SPEED_MPS = [15, 25, 36, 50, 65, 83] as const;
const REF_ACCEL = [26, 22, 18, 14, 11, 9] as const;
const REF_SHIFT_WINDOW_RPM = [900, 780, 660, 560, 480] as const; // per shift, for a 7600 rpm redline
const REF_REDLINE_RPM = 7600;
const TOP_GEAR_RPM_FACTOR = 0.94; // top gear tops out just under redline

export const TIER_RATE: Record<Tier, number> = {
  street: 0.88,
  sport: 1,
  elite: 1.13,
  kami: 1.26,
};

export type Gear = {
  readonly topSpeedMps: number;
  readonly accel: number;
};

export type Gearing = {
  readonly gears: readonly Gear[];
  readonly shiftWindowsRpm: readonly number[]; // one per shift: gearCount - 1
};

const valueAt = (list: readonly number[], index: number): number => {
  const value = list[index];
  if (value === undefined) throw new Error(`No value at index ${index}`);
  return value;
};

// Reads the reference curve at a fractional position, blending between neighbors.
const sample = (ref: readonly number[], index: number, count: number): number => {
  if (count === 1) return valueAt(ref, 0);
  const position = (index / (count - 1)) * (ref.length - 1);
  const lo = Math.floor(position);
  const hi = Math.min(lo + 1, ref.length - 1);
  const a = valueAt(ref, lo);
  const b = valueAt(ref, hi);
  return a + (b - a) * (position - lo);
};

export const buildGearing = (car: CarProfile): Gearing => {
  const count = car.transmission.gearCount;
  const rate = TIER_RATE[car.tier] * (car.boost ?? 1); // a boosted classic gets a little more than its tier
  const windowScale = car.redlineRpm / REF_REDLINE_RPM;

  const gears = Array.from({ length: count }, (_, i) => ({
    topSpeedMps: sample(REF_TOP_SPEED_MPS, i, count) * rate,
    accel: sample(REF_ACCEL, i, count) * rate,
  }));

  const shiftWindowsRpm = Array.from({ length: count - 1 }, (_, i) =>
    sample(REF_SHIFT_WINDOW_RPM, i, count - 1) * windowScale,
  );

  return { gears, shiftWindowsRpm };
};

export const gearAt = (gearing: Gearing, gear: number): Gear => {
  const g = gearing.gears[gear - 1];
  if (!g) throw new Error(`No gear ${gear}`);
  return g;
};

export const rpmAtSpeed = (car: CarProfile, gearing: Gearing, gear: number, speedMps: number): number => {
  const isTopGear = gear === gearing.gears.length;
  const ceiling = isTopGear ? car.redlineRpm * TOP_GEAR_RPM_FACTOR : car.revLimiterRpm;
  return IDLE_RPM + (speedMps / gearAt(gearing, gear).topSpeedMps) * (ceiling - IDLE_RPM);
};