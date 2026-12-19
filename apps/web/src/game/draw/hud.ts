import { isRaceOver, raceTimeS, type RaceRun } from "@redline/shared";
import type { RunningRacer } from "./primitives";
import { isNarrow, type Screen } from "./screen";

// Sizes in CSS pixels, measured from V19's overlay.
const EDGE = 9;
const CHIP_GAP = 4;
const CHIP_BOTTOM = 10;
const MPS_TO_MPH = 2.23694;

type Chip = { readonly label: string; readonly value: string };

// Text the app puts on the track: what a tap at the line does, and what's riding on this race.
export type Overlay = {
  readonly waiting: boolean; // at the line, before the first tap
  readonly lineCue: string; // e.g. "TAP TRACK TO START · 50 CR ENTRY · BEST OF 3"
  readonly tag: string; // e.g. "OFFLINE · BEST OF 3 · 1–0"
  readonly sheetOpen: boolean; // a phone sheet is up: it shows the stakes and the verdict instead
  readonly rivalGhost: boolean; // live: nothing heard from the opponent for 0.5 s, so their car greys out
  readonly ghost?: boolean; // Beat My Run: the other car is a saved run, drawn see-through with a dashed outline
  readonly labels?: readonly string[]; // names over the cars at the finish, by racer (default YOU / RIVAL)
  readonly spectate?: boolean; // a replay: nobody here is driving, so the top line never asks for a tap
  readonly gapCam?: boolean; // this race is being filmed: the GapCam mark sits top left, in the video too
};

// The one-line hint at the top of the track.
const cueFor = (run: RaceRun, player: RunningRacer, overlay: Overlay): string => {
  const { state } = player;
  if (overlay.waiting || isRaceOver(run) || overlay.spectate) return overlay.lineCue;
  if (!run.green) return state.launch.locked ? "LAUNCH LOCKED" : "TAP TO LOCK LAUNCH";
  if (state.finishTimeS !== null) return "FINISHING…";
  if (state.gear === player.racer.driver.gearing.gears.length) return "TOP GEAR";
  return "TAP ANYWHERE TO SHIFT";
};

const chipsFor = (run: RaceRun, player: RunningRacer): readonly Chip[] => {
  const { state } = player;
  const time = state.finishTimeS ?? Math.max(0, raceTimeS(run));
  return [
    { label: "MPH", value: String(Math.round(state.speedMps * MPS_TO_MPH)) },
    { label: "GEAR", value: String(state.gear) },
    { label: "METERS LEFT", value: String(Math.max(0, Math.round(run.setup.finishM - state.distanceM))) },
    { label: "TIME", value: time.toFixed(2) },
  ];
};

// Phones only have room for the action ("TAP ANYWHERE TO START"); the sheet shows the stakes.
const shortCue = (text: string): string => text.split(" · ")[0] ?? text;

const drawCue = (ctx: CanvasRenderingContext2D, text: string, screen: Screen): void => {
  ctx.save();
  ctx.font = "900 10px system-ui";
  ctx.letterSpacing = "1.1px";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#d6e5fa";
  ctx.shadowColor = "#000";
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2;
  ctx.fillText(isNarrow(screen) ? shortCue(text) : text, screen.width / 2, 10);
  ctx.restore();
};

// GapCam (GapCamRec): while a race is filmed, a "● GapCam" pill in the top-left corner. It's painted on the
// canvas, so it's in every frame of the video, and the red dot blinks once a second like a camera's REC light.
const GAPCAM_TOP = 8;
const GAPCAM_H = 22;
const drawGapCam = (ctx: CanvasRenderingContext2D, clockS: number): void => {
  ctx.save();
  ctx.font = "italic 900 13px system-ui";
  ctx.letterSpacing = "-0.2px";
  const w = 9 + 9 + 6 + ctx.measureText("GapCam").width + 9; // padding, dot, gap, word, padding
  ctx.fillStyle = "rgba(8, 12, 20, 0.62)";
  ctx.beginPath();
  ctx.roundRect(EDGE + 1, GAPCAM_TOP, w, GAPCAM_H, 7);
  ctx.fill();
  // The dot: on for half a second, then dim for half a second.
  const lit = clockS % 1 < 0.5;
  ctx.fillStyle = lit ? "#ff3b52" : "rgba(255, 59, 82, 0.15)";
  if (lit) {
    ctx.shadowColor = "#ff3b52";
    ctx.shadowBlur = 8;
  }
  ctx.beginPath();
  ctx.arc(EDGE + 1 + 9 + 4.5, GAPCAM_TOP + GAPCAM_H / 2, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#f5f7ff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("GapCam", EDGE + 1 + 9 + 9 + 6, GAPCAM_TOP + GAPCAM_H / 2 + 1);
  ctx.restore();
};

// Small label in the top-left corner during a race: the mode and the stakes. Under the GapCam pill when filming.
const drawTag = (ctx: CanvasRenderingContext2D, text: string, below: boolean): void => {
  ctx.save();
  ctx.font = "800 9px system-ui";
  ctx.letterSpacing = "1px";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#8fa3c0";
  ctx.shadowColor = "#000";
  ctx.shadowBlur = 4;
  ctx.fillText(text, EDGE + 3, below ? GAPCAM_TOP + GAPCAM_H + 8 : 30);
  ctx.restore();
};

const drawChips = (ctx: CanvasRenderingContext2D, chips: readonly Chip[], screen: Screen): void => {
  const chipH = isNarrow(screen) ? 41 : 44;
  const valueSize = isNarrow(screen) ? 17 : 19;
  const w = (screen.width - EDGE * 2 - CHIP_GAP * (chips.length - 1)) / chips.length;
  const top = screen.height - CHIP_BOTTOM - chipH;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  chips.forEach((chip, i) => {
    const x = EDGE + i * (w + CHIP_GAP);
    const bg = ctx.createLinearGradient(0, top, 0, top + chipH);
    bg.addColorStop(0, "#09111bcf");
    bg.addColorStop(1, "#101a29d9");
    ctx.fillStyle = bg;
    ctx.strokeStyle = "#3b495d";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 0.5, top + 0.5, w - 1, chipH - 1, 6);
    ctx.fill();
    ctx.stroke();

    ctx.letterSpacing = "1px";
    ctx.font = "800 7px system-ui";
    ctx.fillStyle = "#9daac2";
    ctx.fillText(chip.label, x + w / 2, top + 6);
    ctx.letterSpacing = "0px";
    ctx.font = `700 ${valueSize}px system-ui`;
    ctx.fillStyle = "#f3f7ff";
    ctx.fillText(chip.value, x + w / 2, top + 16);
  });
  ctx.restore();
};

// Two thin bars along the bottom edge: you (cyan) and the rival (orange).
const drawProgress = (
  ctx: CanvasRenderingContext2D, run: RaceRun, player: RunningRacer, rival: RunningRacer | undefined, screen: Screen,
): void => {
  const w = screen.width - EDGE * 2;
  const top = screen.height - 5;
  const share = (r: RunningRacer): number => Math.min(1, Math.max(0, r.state.distanceM / run.setup.finishM));
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(EDGE, top, w, 3, 6);
  ctx.clip();
  ctx.fillStyle = "#2a3445";
  ctx.fillRect(EDGE, top, w, 3);
  ctx.fillStyle = "#48e3ff";
  ctx.fillRect(EDGE, top, w * share(player), 3);
  if (rival) {
    ctx.fillStyle = "#ff865f";
    ctx.fillRect(EDGE, top + 1.5, w * share(rival), 1.5);
  }
  ctx.restore();
};

export const drawHud = (
  ctx: CanvasRenderingContext2D,
  run: RaceRun,
  player: RunningRacer,
  rival: RunningRacer | undefined,
  screen: Screen,
  overlay: Overlay,
  clockS: number,
): void => {
  drawCue(ctx, cueFor(run, player, overlay), screen);
  if (overlay.gapCam) drawGapCam(ctx, clockS);
  if (!overlay.waiting) drawTag(ctx, overlay.tag, overlay.gapCam === true);
  drawChips(ctx, chipsFor(run, player), screen);
  drawProgress(ctx, run, player, rival, screen);
};