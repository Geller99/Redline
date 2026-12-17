import { launchWindow, type RaceRun } from "@redline/shared";
import { displayRpm } from "../rpm";
import { box, type RunningRacer } from "./primitives";

type Zone = { readonly lo: number; readonly hi: number }; // fractions of the bar

type Palette = {
  readonly panel: string;
  readonly label: string;
  readonly reading: string;
  readonly track: string;
  readonly fill: string;
  readonly zone: string;
  readonly zoneReady: string;
  readonly red: string;
  readonly needle: string;
};

const PALETTE: Record<"player" | "rival", Palette> = {
  player: {
    panel: "#0a111bd9", label: "#cbd6e6", reading: "#eef5ff", track: "#354151",
    fill: "#5597bc", zone: "#36c98d", zoneReady: "#9affc2", red: "#c65069", needle: "#fff",
  },
  rival: {
    panel: "#16161fce", label: "#ffc5a4", reading: "#e8ded7", track: "#453e43",
    fill: "#bd785c", zone: "#36936e", zoneReady: "#80e8ad", red: "#a9495b", needle: "#fff0de",
  },
};

// A short text call shown above the bar, like "PERFECT SHIFT" over the rival.
export type BarCall = { readonly text: string; readonly color: string };

// The green area: the launch window during the countdown, the shift window after.
const greenZone = (r: RunningRacer, countdown: boolean, toBar: (rpm: number) => number): Zone | null => {
  const { car, gearing, skillScale } = r.racer.driver;
  if (countdown) {
    const { lo, hi } = launchWindow(r.racer.driver);
    return { lo: toBar(lo * car.redlineRpm), hi: toBar(hi * car.redlineRpm) };
  }
  const shiftWindow = gearing.shiftWindowsRpm[r.state.gear - 1];
  if (shiftWindow === undefined) return null; // top gear: nothing to shift into
  return { lo: toBar(car.redlineRpm - shiftWindow * skillScale), hi: toBar(car.redlineRpm) };
};

export const drawRpmBar = (
  ctx: CanvasRenderingContext2D,
  r: RunningRacer,
  x: number,
  y: number,
  run: RaceRun,
  waiting: boolean, // at the line, before the player's first tap
  isPlayer: boolean,
  call: BarCall | null,
): void => {
  const { car } = r.racer.driver;
  const { state } = r;
  if (state.finishTimeS !== null) return;

  const colors = PALETTE[isPlayer ? "player" : "rival"];
  // Launch mode only once the 3-2-1 is running. Waiting at the line shows the gear, like V19 ("G1").
  const countdown = !run.green && !waiting;
  const toBar = (rpm: number): number => Math.min(1, Math.max(0, rpm / car.revLimiterRpm));
  const rpm = displayRpm(r, run);
  const locked = countdown && rpm >= state.launch.rpm && state.launch.locked;
  const pct = toBar(rpm);
  const redlineAt = toBar(car.redlineRpm);
  const zone = greenZone(r, countdown, toBar);
  const canAct = countdown ? !locked : state.shiftDelayS <= 0;
  const ready = canAct && zone !== null && pct >= zone.lo && pct <= zone.hi;

  const left = x - 57;
  const top = y - 79;
  const w = 114;
  const h = 9;

  box(ctx, left - 5, top - 15, w + 10, 29, 5, colors.panel);
  ctx.font = "800 9px system-ui";
  ctx.textAlign = "left";
  ctx.fillStyle = colors.label;
  const gearLabel = isPlayer ? `G${state.gear}` : `RIVAL G${state.gear}`;
  ctx.fillText(countdown ? (locked ? "LOCKED" : isPlayer ? "LAUNCH" : "RIVAL") : gearLabel, left, top - 4);
  ctx.textAlign = "right";
  ctx.fillStyle = ready && isPlayer ? "#7affb7" : colors.reading;
  ctx.fillText(`${Math.round(rpm).toLocaleString("en-US")} RPM`, left + w, top - 4);

  box(ctx, left, top, w, h, 2, colors.track);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, top, w, h, 2);
  ctx.clip();
  ctx.fillStyle = colors.fill;
  ctx.fillRect(left, top, w * pct, h);
  if (zone) {
    ctx.fillStyle = ready ? colors.zoneReady : colors.zone;
    ctx.fillRect(left + w * zone.lo, top, w * (zone.hi - zone.lo), h);
  }
  ctx.fillStyle = colors.red;
  ctx.fillRect(left + w * redlineAt, top, w * (1 - redlineAt), h);
  ctx.fillStyle = colors.needle;
  ctx.fillRect(left + w * pct - 1, top, 2, h);
  ctx.restore();

  if (isPlayer && ready) {
    ctx.font = "italic 900 11px system-ui";
    ctx.textAlign = "center";
    ctx.fillStyle = "#8cffb7";
    ctx.fillText(countdown ? "LOCK NOW" : "SHIFT NOW", x, top - 21);
  } else if (call) {
    ctx.font = "italic 900 10px system-ui";
    ctx.textAlign = "center";
    ctx.fillStyle = call.color;
    ctx.fillText(call.text, x, top - 21);
  }
};