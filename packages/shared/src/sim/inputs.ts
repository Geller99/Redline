// packages/shared/src/sim/inputs.ts

export type InputType = "launch" | "shift" | "nos" | "downshift";

export type RaceInput = {
  readonly t: number; // seconds from green light; launch is negative
  readonly type: InputType;
};

export type InputLog = readonly RaceInput[];

const COUNTDOWN_SECONDS = 3;

export const isValidLog = (log: InputLog): boolean => {
  let launches = 0;
  let previousT = -Infinity;

  for (const { t, type } of log) {
    if (!Number.isFinite(t)) return false;
    if (t < previousT) return false;
    previousT = t;

    if (type === "launch") {
      launches++;
      if (launches > 1) return false;
      if (t < -COUNTDOWN_SECONDS || t >= 0) return false;
    } else if (t < 0) {
      return false;
    }
  }

  return true;
};