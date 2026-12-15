// packages/shared/src/sim/carState.ts

import type { CarProfile } from "../cars/types";

export const IDLE_RPM = 900;
export const COOL_HEAT = 24;

export type ShiftRecord = {
  readonly fromGear: number;
  readonly rpm: number;
  readonly score: number; // 0–100
};

export type CarState = {
  readonly distanceM: number;
  readonly speedMps: number;
  readonly gear: number;
  readonly rpm: number;
  readonly shiftDelayS: number;        // time left in a gear change
  readonly finishTimeS: number | null; // null until they cross the line
  readonly launch: { readonly locked: boolean; readonly rpm: number };
  readonly wheelspin: { readonly leftS: number; readonly maxS: number };
  readonly bogS: number;               // time left in a bogged launch
  readonly boost: number;              // short push after a good shift
  readonly heat: number;               // 24–100
  readonly peakHeat: number;
  readonly nos: { readonly leftS: number; readonly used: boolean };
  readonly wear: { readonly engine: number; readonly tires: number }; // added this race
  readonly shifts: readonly ShiftRecord[];
};

export const createInitialState = (_car: CarProfile): CarState => ({
  distanceM: 0,
  speedMps: 0,
  gear: 1,
  rpm: IDLE_RPM,
  shiftDelayS: 0,
  finishTimeS: null,
  launch: { locked: false, rpm: IDLE_RPM },
  wheelspin: { leftS: 0, maxS: 0 },
  bogS: 0,
  boost: 0,
  heat: COOL_HEAT,
  peakHeat: COOL_HEAT,
  nos: { leftS: 0, used: false },
  wear: { engine: 0, tires: 0 },
  shifts: [],
});