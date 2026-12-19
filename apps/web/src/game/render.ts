import { isRaceOver, type RaceRun } from "@redline/shared";
import { drawCar } from "./draw/car";
import { drawHud, type Overlay } from "./draw/hud";
import { drawNotice } from "./draw/notice";
import { drawParticles } from "./draw/particles";
import { WORLD_W, box, type RunningRacer } from "./draw/primitives";
import { drawRoad } from "./draw/road";
import { drawRpmBar } from "./draw/rpmBar";
import type { Screen } from "./draw/screen";
import { isFlashing, type Effects, type Notice } from "./effects";
import { laneX, screenY, type Layout } from "./layout";

const MIN_WORLD_H = 260;

// Matches the canvas's pixel buffer to its on-screen size.
export const fitCanvas = (canvas: HTMLCanvasElement): Screen => {
  const width = Math.max(1, canvas.clientWidth);
  const height = Math.max(1, canvas.clientHeight);
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const pixelW = Math.round(width * dpr);
  const pixelH = Math.round(height * dpr);
  if (canvas.width !== pixelW || canvas.height !== pixelH) {
    canvas.width = pixelW;
    canvas.height = pixelH;
  }
  return { width, height, dpr };
};

// The world is always 440 wide; its height follows the screen's shape.
export const worldHeight = (screen: Screen): number =>
  Math.max(MIN_WORLD_H, (WORLD_W * screen.height) / screen.width);

const drawGap = (ctx: CanvasRenderingContext2D, player: RunningRacer, rival: RunningRacer): void => {
  const diff = player.state.distanceM - rival.state.distanceM;
  box(ctx, 150, 22, 140, 28, 6, "#08101acc");
  ctx.font = "800 12px system-ui";
  ctx.textAlign = "center";
  ctx.fillStyle = diff >= 0 ? "#68ffbf" : "#ff8d95";
  ctx.fillText(`${Math.abs(diff).toFixed(1)} m ${diff >= 0 ? "AHEAD" : "BEHIND"}`, 220, 40);
};

// V19's title card while the cars wait at the line.
const lineNotice = (finishM: number): Notice => ({
  title: "MIDNIGHT RUN",
  detail: `${Math.round(finishM)} METERS • ONE WINNER`,
  color: "#fff",
  untilS: Infinity,
});

const GHOST_ALPHA = 0.42; // Beat My Run: the saved run you race shows through the road

// The ghost's dashed outline (BestRace): it can't be mistaken for a live rival.
const drawGhostOutline = (ctx: CanvasRenderingContext2D, x: number, y: number): void => {
  ctx.save();
  ctx.strokeStyle = "#c9f3ff";
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.roundRect(x - 31, y - 52, 62, 104, 10);
  ctx.stroke();
  ctx.restore();
};

const shakeOffset = (shake: number): number => (shake > 0.05 ? (Math.random() * 2 - 1) * shake : 0);

export const drawFrame = (
  ctx: CanvasRenderingContext2D,
  run: RaceRun,
  playerIndex: number,
  layout: Layout,
  screen: Screen,
  clockS: number,
  fx: Effects,
  overlay: Overlay,
): void => {
  const player = run.racers[playerIndex];
  if (!player) return;
  const rivalIndex = run.racers.findIndex((_, i) => i !== playerIndex);
  const rival = run.racers[rivalIndex];
  const pixelW = screen.width * screen.dpr;
  const pixelH = screen.height * screen.dpr;

  // Pass 1, the world: 440 units wide, scaled up to fill the stage.
  ctx.setTransform(pixelW / WORLD_W, 0, 0, pixelH / layout.height, 0, 0);
  ctx.clearRect(0, 0, WORLD_W, layout.height);
  ctx.save();
  ctx.translate(shakeOffset(fx.shake), shakeOffset(fx.shake));

  drawRoad(ctx, layout.height, layout.baseY, layout.cameraM, run.setup.finishM, player.state.speedMps);

  const rivalY = rival ? screenY(layout, rival.state.distanceM) : 0;
  const rivalOnScreen = rival !== undefined && rivalY > -100 && rivalY < layout.height + 100;
  const rivalAlpha = overlay.ghost ? GHOST_ALPHA : overlay.rivalGhost ? 0.35 : 1; // a saved run, or a live opponent gone quiet
  if (rival && rivalOnScreen) {
    ctx.globalAlpha = rivalAlpha;
    drawCar(ctx, rival, laneX(false), rivalY, false, clockS, isFlashing(fx, rivalIndex, clockS), overlay.labels?.[rivalIndex]);
    ctx.globalAlpha = 1;
    if (overlay.ghost) drawGhostOutline(ctx, laneX(false), rivalY);
  }
  drawCar(ctx, player, laneX(true), layout.baseY, true, clockS, isFlashing(fx, playerIndex, clockS), overlay.labels?.[playerIndex]);
  drawParticles(ctx, fx.particles);

  // Rival bar only while it fits on screen below the top banner.
  // overlay.waiting tells the bars we're still at the line, so they show "G1" instead of "LAUNCH".
   if (rival && rivalOnScreen && rivalY - 79 > 58 && rivalY - 79 < layout.height - 12) {
    ctx.globalAlpha = rivalAlpha;
    drawRpmBar(ctx, rival, laneX(false), rivalY, run, overlay.waiting, false, fx.racers[rivalIndex]?.call ?? null);
    ctx.globalAlpha = 1;
  }
  drawRpmBar(ctx, player, laneX(true), layout.baseY, run, overlay.waiting, true, null);

  if (!fx.notice && rival && run.green && player.state.finishTimeS === null) drawGap(ctx, player, rival);
  ctx.restore();

  // Pass 2, the overlay: plain CSS pixels, so text stays the same size on any screen.
  ctx.setTransform(screen.dpr, 0, 0, screen.dpr, 0, 0);
  drawHud(ctx, run, player, rival, screen, overlay, clockS);
  // On phones the results sheet shows VICTORY or DEFEAT big, so the canvas doesn't repeat it.
  const verdictInSheet = overlay.sheetOpen && isRaceOver(run);
  const notice = verdictInSheet ? null : fx.notice ?? (overlay.waiting ? lineNotice(run.setup.finishM) : null);
  if (notice) drawNotice(ctx, notice, screen);
};