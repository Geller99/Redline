import {
  launchRpmAt,
  raceTimeS,
  type BodyStyle,
  type RaceRun,
} from "@redline/shared";

type RunningRacer = RaceRun["racers"][number];

const WORLD_W = 440; // drawing coordinates are always 440 wide; the canvas scales to fit
const MIN_WORLD_H = 260;
const PX_PER_M = 5;
const PLAYER_LANE_X = 155;
const RIVAL_LANE_X = 285;

export type View = { readonly height: number };

const BODY_SCALE: Record<BodyStyle, readonly [number, number]> = {
  coupe: [1, 1],
  muscle: [1.09, 1.04],
  hatch: [0.94, 0.88],
};

const box = (
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number, radius: number, color: string,
): void => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
};

// Matches the canvas's pixel size to its on-screen size, and maps 440-wide world units onto it.
export const fitCanvas = (canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): View => {
  const cssW = Math.max(1, canvas.clientWidth);
  const cssH = Math.max(1, canvas.clientHeight);
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const pixelW = Math.round(cssW * dpr);
  const pixelH = Math.round(cssH * dpr);
  if (canvas.width !== pixelW || canvas.height !== pixelH) {
    canvas.width = pixelW;
    canvas.height = pixelH;
  }
  const height = Math.max(MIN_WORLD_H, (WORLD_W * cssH) / cssW);
  ctx.setTransform(canvas.width / WORLD_W, 0, 0, canvas.height / height, 0, 0);
  return { height };
};

// ── Road ────────────────────────────────────────────────

const drawRoad = (
  ctx: CanvasRenderingContext2D,
  height: number, baseY: number, cameraM: number, finishM: number, speedMps: number,
): void => {
  const offset = cameraM * PX_PER_M;
  ctx.fillStyle = "#101925";
  ctx.fillRect(0, 0, WORLD_W, height);

  // Buildings on both sides
  const first = Math.floor((baseY + offset - height) / 95) - 1;
  const last = Math.ceil((baseY + offset) / 95) + 1;
  for (let k = first; k <= last; k++) {
    const y = baseY + offset - k * 95;
    for (const side of [0, 1]) {
      const x = side ? 369 : 7;
      box(ctx, x, y - 30, 64, 78, 5, "#202d3a");
      box(ctx, x + 5, y - 25, 54, 68, 3, k % 3 === 0 ? "#354151" : "#293545");
      ctx.fillStyle = "#111c2a";
      ctx.fillRect(x + 10, y - 17, 44, 8);
      for (let j = 0; j < 3; j++) {
        ctx.fillStyle = (k + j) % 3 === 0 ? "#927c63" : "#3d6375";
        ctx.fillRect(x + 12 + j * 14, y + 5, 8, 5);
      }
      ctx.fillStyle = "#121c28";
      ctx.fillRect(side ? 359 : 75, y - 38, 4, 90);
    }
  }

  // Asphalt and edge lines
  const asphalt = ctx.createLinearGradient(83, 0, 357, 0);
  asphalt.addColorStop(0, "#262d38");
  asphalt.addColorStop(0.5, "#383f4b");
  asphalt.addColorStop(1, "#262d38");
  ctx.fillStyle = asphalt;
  ctx.fillRect(83, 0, 274, height);
  for (const x of [83, 352]) {
    ctx.fillStyle = "#e1e4ed";
    ctx.fillRect(x, 0, 5, height);
  }

  // Center dashes, curbs and curb lights
  for (let i = -2; i < Math.ceil(height / 64) + 2; i++) {
    const y = (offset % 64) + i * 64;
    ctx.fillStyle = "#bfc7d177";
    ctx.fillRect(218, y, 4, 32);
    for (const side of [0, 1]) {
      ctx.fillStyle = i % 2 === 0 ? "#c53e58" : "#b7c0d0";
      ctx.fillRect(side ? 357 : 73, y, 10, 30);
      const glow = side ? "#ff826a" : "#58ddff";
      ctx.fillStyle = glow;
      ctx.shadowColor = glow;
      ctx.shadowBlur = 8;
      ctx.fillRect(side ? 367 : 69, y + 8, 3, 12);
      ctx.shadowBlur = 0;
    }
  }

  // Asphalt grain
  for (let i = 0; i < 60; i++) {
    const y = (((i * 83 + offset) % height) + height) % height;
    ctx.fillStyle = "#ffffff0b";
    ctx.fillRect(93 + ((i * 67) % 252), y, 1, 5);
  }

  // Speed lines
  if (speedMps > 12) {
    ctx.strokeStyle = "#c7e9ff22";
    ctx.lineWidth = 1;
    for (let i = 0; i < 20; i++) {
      const y = (i * 71 + offset * 1.5) % height;
      const x = 90 + ((i * 83) % 260);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 10 + speedMps * 0.8);
      ctx.stroke();
    }
  }

  // Start and finish lines
  for (const [distanceM, label] of [[0, "START"], [finishM, "FINISH"]] as const) {
    const y = baseY - (distanceM - cameraM) * PX_PER_M - 40;
    if (y < -30 || y > height + 30) continue;
    for (let row = 0; row < 2; row++) {
      for (let k = 0; k < 20; k++) {
        ctx.fillStyle = (row + k) % 2 ? "#141924" : "#f7f9ff";
        ctx.fillRect(88 + k * 13.2, y + row * 10, 13.2, 10);
      }
    }
    ctx.font = "900 13px system-ui";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.fillText(label, 220, y - 8);
  }
};

// ── Cars ────────────────────────────────────────────────

const drawCar = (
  ctx: CanvasRenderingContext2D,
  r: RunningRacer, x: number, y: number, isPlayer: boolean, clockS: number,
): void => {
  const { car } = r.racer.driver;
  const { state } = r;
  const color = car.look.color;
  const dark = isPlayer ? "#17344b" : "#392633";
  const light = isPlayer ? "#d1f4ff" : "#ffe0c8";
  const [scaleX, scaleY] = BODY_SCALE[car.look.bodyStyle];

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scaleX * 0.84, scaleY * 0.84);

  // Tire smoke while the wheels spin
  if (state.wheelspin.leftS > 0) {
    const strength = Math.min(1, state.wheelspin.leftS / Math.max(state.wheelspin.maxS, 0.01));
    const smokeY = car.drivetrain === "FWD" ? -25 : 35;
    for (let j = 0; j < 5; j++) {
      for (const wheelX of [-23, 23]) {
        ctx.fillStyle = `rgba(191,204,210,${strength * (0.15 - j * 0.019)})`;
        ctx.beginPath();
        ctx.arc(wheelX + Math.sin(clockS * 12 + j) * 4, smokeY + j * 11, 7 + j * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Shadow and tires
  ctx.fillStyle = "#0007";
  ctx.beginPath();
  ctx.ellipse(4, 7, 34, 56, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const tireX of [-30, 22]) {
    for (const tireY of [-33, 20]) box(ctx, tireX, tireY, 8, 25, 3, "#080b11");
  }

  // Body
  const body = ctx.createLinearGradient(-28, -50, 28, 48);
  body.addColorStop(0, light);
  body.addColorStop(0.22, color);
  body.addColorStop(0.6, dark);
  body.addColorStop(1, color);
  ctx.fillStyle = body;
  ctx.strokeStyle = light;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-16, -53);
  ctx.quadraticCurveTo(-26, -48, -26, -31);
  ctx.lineTo(-25, -15);
  ctx.lineTo(-21, 4);
  ctx.lineTo(-28, 31);
  ctx.quadraticCurveTo(-28, 48, -17, 51);
  ctx.lineTo(17, 51);
  ctx.quadraticCurveTo(28, 48, 28, 31);
  ctx.lineTo(21, 4);
  ctx.lineTo(25, -15);
  ctx.lineTo(26, -31);
  ctx.quadraticCurveTo(26, -48, 16, -53);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glass, roof, details
  box(ctx, -18, -49, 36, 5, 2, "#17212e");
  box(ctx, -14, -40, 28, 16, 4, "#132c40");
  ctx.fillStyle = "#a4d5f055";
  ctx.fillRect(-11, -38, 22, 3);
  box(ctx, -13, -21, 26, 28, 5, color);
  box(ctx, -13, 10, 26, 14, 4, "#182638");
  ctx.fillStyle = "#bce4fc22";
  ctx.fillRect(-10, 12, 20, 3);
  ctx.fillStyle = "#e2f2ff88";
  ctx.fillRect(-2, -47, 4, 21);
  ctx.fillRect(-2, 26, 4, 15);
  ctx.fillStyle = "#101e29";
  for (const sideX of [-19, 15]) {
    ctx.fillRect(sideX, -6, 4, 19);
    ctx.fillRect(sideX, 29, 4, 10);
  }
  box(ctx, -31, 42, 62, 7, 2, "#111a27");
  box(ctx, -23, 37, 4, 9, 1, "#101720");
  box(ctx, 19, 37, 4, 9, 1, "#101720");

  // Headlights and taillights
  ctx.shadowBlur = 12;
  ctx.shadowColor = "#aef1ff";
  box(ctx, -19, -49, 11, 5, 2, "#e6fbff");
  box(ctx, 8, -49, 11, 5, 2, "#e6fbff");
  ctx.shadowColor = "#ff294b";
  box(ctx, -20, 45, 11, 4, 1, "#ff354c");
  box(ctx, 9, 45, 11, 4, 1, "#ff354c");
  ctx.shadowBlur = 0;

  // Exhaust flames: blue on NOS, orange after a good shift
  const nos = state.nos.leftS > 0;
  if (nos || state.boost > 0.1) {
    for (const flameX of [-12, 12]) {
      ctx.fillStyle = nos ? "#4acfff" : "#ff823e";
      ctx.beginPath();
      ctx.moveTo(flameX - 4, 49);
      ctx.lineTo(flameX, 60 + 3 + Math.random() * (nos ? 27 : 15));
      ctx.lineTo(flameX + 4, 49);
      ctx.fill();
      ctx.fillStyle = "#fff2ae";
      ctx.beginPath();
      ctx.moveTo(flameX - 2, 49);
      ctx.lineTo(flameX, 60);
      ctx.lineTo(flameX + 2, 49);
      ctx.fill();
    }
  }

  // Number and label
  ctx.font = "italic 900 13px system-ui";
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.fillText(isPlayer ? "07" : "21", 0, -1);
  if (state.finishTimeS !== null) {
    ctx.font = "900 10px system-ui";
    ctx.fillStyle = light;
    ctx.fillText(isPlayer ? "YOU" : "RIVAL", 0, -65);
  }
  ctx.restore();
};

// ── RPM bar above the player's car ──────────────────────

const drawRpmBar = (ctx: CanvasRenderingContext2D, r: RunningRacer, x: number, y: number, run: RaceRun): void => {
  const { car, gearing, skillScale } = r.racer.driver;
  const { state } = r;
  if (state.finishTimeS !== null) return;

  const countdown = !run.green;
  const rpm = countdown && !state.launch.locked ? launchRpmAt(car, raceTimeS(run)) : state.rpm;
  const pct = Math.min(1, Math.max(0, rpm / car.revLimiterRpm));
  const shiftWindow = gearing.shiftWindowsRpm[state.gear - 1];
  const hi = car.redlineRpm / car.revLimiterRpm;
  const lo = shiftWindow === undefined ? null : (car.redlineRpm - shiftWindow * skillScale) / car.revLimiterRpm;
  const ready = !countdown && lo !== null && state.shiftDelayS <= 0 && pct >= lo && pct <= hi;

  const left = x - 57;
  const top = y - 79;
  const w = 114;
  const h = 9;

  box(ctx, left - 5, top - 15, w + 10, 29, 5, "#0a111bd9");
  ctx.font = "800 9px system-ui";
  ctx.textAlign = "left";
  ctx.fillStyle = "#cbd6e6";
  ctx.fillText(countdown ? (state.launch.locked ? "LOCKED" : "LAUNCH") : `G${state.gear}`, left, top - 4);
  ctx.textAlign = "right";
  ctx.fillStyle = ready ? "#7affb7" : "#eef5ff";
  ctx.fillText(`${Math.round(rpm).toLocaleString("en-US")} RPM`, left + w, top - 4);

  box(ctx, left, top, w, h, 2, "#354151");
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(left, top, w, h, 2);
  ctx.clip();
  ctx.fillStyle = "#5597bc";
  ctx.fillRect(left, top, w * pct, h);
  if (lo !== null && !countdown) {
    ctx.fillStyle = ready ? "#9affc2" : "#36c98d";
    ctx.fillRect(left + w * lo, top, w * (hi - lo), h);
  }
  ctx.fillStyle = "#c65069";
  ctx.fillRect(left + w * hi, top, w * (1 - hi), h);
  ctx.fillStyle = "#fff";
  ctx.fillRect(left + w * pct - 1, top, 2, h);
  ctx.restore();

  if (ready) {
    ctx.font = "italic 900 11px system-ui";
    ctx.textAlign = "center";
    ctx.fillStyle = "#8cffb7";
    ctx.fillText("SHIFT NOW", x, top - 21);
  }
};

// ── Gap readout ─────────────────────────────────────────

const drawGap = (ctx: CanvasRenderingContext2D, player: RunningRacer, rival: RunningRacer): void => {
  const diff = player.state.distanceM - rival.state.distanceM;
  box(ctx, 150, 22, 140, 28, 6, "#08101acc");
  ctx.font = "800 12px system-ui";
  ctx.textAlign = "center";
  ctx.fillStyle = diff >= 0 ? "#68ffbf" : "#ff8d95";
  ctx.fillText(`${Math.abs(diff).toFixed(1)} m ${diff >= 0 ? "AHEAD" : "BEHIND"}`, 220, 40);
};

// ── One frame ───────────────────────────────────────────

export const drawFrame = (
  ctx: CanvasRenderingContext2D,
  run: RaceRun,
  playerIndex: number,
  view: View,
  clockS: number,
): void => {
  const player = run.racers[playerIndex];
  if (!player) return;
  const rival = run.racers.find((_, i) => i !== playerIndex);

  const baseY = Math.round(Math.min(view.height * 0.63, view.height - 100));
  const cameraM = player.state.distanceM;
  const yFor = (distanceM: number): number => baseY - (distanceM - cameraM) * PX_PER_M;

  ctx.clearRect(0, 0, WORLD_W, view.height);
  drawRoad(ctx, view.height, baseY, cameraM, run.setup.finishM, player.state.speedMps);

  if (rival) {
    const rivalY = yFor(rival.state.distanceM);
    if (rivalY > -100 && rivalY < view.height + 100) drawCar(ctx, rival, RIVAL_LANE_X, rivalY, false, clockS);
  }
  drawCar(ctx, player, PLAYER_LANE_X, baseY, true, clockS);
  drawRpmBar(ctx, player, PLAYER_LANE_X, baseY, run);

  if (rival && run.green && player.state.finishTimeS === null) drawGap(ctx, player, rival);
};