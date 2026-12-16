import type { RaceRun } from "@redline/shared";

export const WORLD_W = 440;
export const PX_PER_M = 5;
export const PLAYER_LANE_X = 155;
export const RIVAL_LANE_X = 285;

export type RunningRacer = RaceRun["racers"][number];

export const box = (
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, radius: number, color: string,
): void => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
};