import type { RaceRun } from "@redline/shared";
import { PLAYER_LANE_X, PX_PER_M, RIVAL_LANE_X } from "./draw/primitives";

// Where things sit in the 440-wide world. Shared by drawing and effects so bursts land on the cars.
export type Layout = {
  readonly height: number;
  readonly baseY: number; // the player's car is always drawn here
  readonly cameraM: number;
};

const MIN_BASE_Y = 150; // never push the cars into the top banner

// coveredH: world units hidden at the bottom (a phone sheet). The cars sit in what's left.
export const layoutFor = (run: RaceRun, playerIndex: number, height: number, coveredH = 0): Layout => {
  const visible = height - coveredH;
  return {
    height,
    baseY: Math.round(Math.max(MIN_BASE_Y, Math.min(visible * 0.63, visible - 100))), // V19's camera position
    cameraM: run.racers[playerIndex]?.state.distanceM ?? 0,
  };
};

export const screenY = (layout: Layout, distanceM: number): number =>
  layout.baseY - (distanceM - layout.cameraM) * PX_PER_M;

export const laneX = (isPlayer: boolean): number => (isPlayer ? PLAYER_LANE_X : RIVAL_LANE_X);