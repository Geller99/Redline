import { PLAYER_LANE_X, PX_PER_M, RIVAL_LANE_X } from "./draw/primitives";
import type { RaceRun } from "@redline/shared";

// Where things sit on screen. Shared by drawing and effects so bursts land on the cars.
export type Layout = {
  readonly height: number;
  readonly baseY: number; // the player's car is always drawn here
  readonly cameraM: number;
};

export const layoutFor = (run: RaceRun, playerIndex: number, height: number): Layout => ({
  height,
  baseY: Math.round(Math.min(height * 0.63, height - 100)),
  cameraM: run.racers[playerIndex]?.state.distanceM ?? 0,
});

export const screenY = (layout: Layout, distanceM: number): number =>
  layout.baseY - (distanceM - layout.cameraM) * PX_PER_M;

export const laneX = (isPlayer: boolean): number => (isPlayer ? PLAYER_LANE_X : RIVAL_LANE_X);