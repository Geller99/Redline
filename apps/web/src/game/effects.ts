import {
  OVERHEAT_HEAT,
  isRaceOver,
  launchWindow,
  raceTimeS,
  type LaunchQuality,
  type RaceRun,
  type ShiftQuality,
  type ShiftRecord,
} from "@redline/shared";
import type { SoundCue } from "./audio/cues";
import type { BarCall } from "./draw/rpmBar";
import { laneX, screenY, type Layout } from "./layout";

export type Notice = {
  readonly title: string;
  readonly detail: string;
  readonly color: string;
  readonly untilS: number; // page clock time it disappears
};

// One spark from a shift burst. Mutable on purpose: hundreds move every frame.
export type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  readonly max: number;
  readonly color: string;
  readonly size: number;
};

type TimedCall = BarCall & { readonly untilS: number };

// What the effects layer has already reacted to, per car.
type RacerFx = {
  shiftsSeen: number;
  flashUntilS: number;
  call: TimedCall | null;
};

export type Effects = {
  notice: Notice | null;
  lastCountdown: number | null;
  sawGreen: boolean;
  sawLaunchLock: boolean;
  sawLaunchResult: boolean;
  sawNos: boolean;
  sawOverheat: boolean;
  sawFinish: boolean;
  sawRaceOver: boolean;
  lastGear: number;
  racers: RacerFx[];
  particles: Particle[];
  shake: number;
  lastClockS: number | null;
  sounds: SoundCue[]; // queued this frame, played and cleared by the race loop
};

export const createEffects = (racerCount: number): Effects => ({
  notice: null,
  lastCountdown: null,
  sawGreen: false,
  sawLaunchLock: false,
  sawLaunchResult: false,
  sawNos: false,
  sawOverheat: false,
  sawFinish: false,
  sawRaceOver: false,
  lastGear: 1,
  racers: Array.from({ length: racerCount }, () => ({ shiftsSeen: 0, flashUntilS: 0, call: null })),
  particles: [],
  shake: 0,
  lastClockS: null,
  sounds: [],
});

const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const SHAKE_PX = 4;
const FLASH_S = 0.23;
const SHIFT_NOTICE_S = 0.48;
const RIVAL_CALL_S = 0.55;
const CONFETTI = ["#ffca66", "#59ffbc", "#50dfff", "#ff779e"];

const LAUNCH_TITLE: Record<LaunchQuality, string> = {
  perfect: "PERFECT LAUNCH",
  wheelspin: "WHEELSPIN",
  bogged: "BOGGED LAUNCH",
};

const LAUNCH_COLOR: Record<LaunchQuality, string> = {
  perfect: "#65e6b0",
  wheelspin: "#ff9d74",
  bogged: "#f3cb85",
};

const SHIFT_TITLE: Record<ShiftQuality, string> = {
  pinpoint: "PINPOINT SHIFT!",
  perfect: "PERFECT SHIFT",
  good: "GOOD SHIFT",
  early: "EARLY SHIFT",
  late: "LATE SHIFT",
};

const SHIFT_COLOR: Record<ShiftQuality, string> = {
  pinpoint: "#5fffc0",
  perfect: "#5fffc0",
  good: "#ffd375",
  early: "#ff6577",
  late: "#ff6577",
};

const RIVAL_CALL: Record<ShiftQuality, BarCall> = {
  pinpoint: { text: "PERFECT SHIFT", color: "#8affb8" },
  perfect: { text: "PERFECT SHIFT", color: "#8affb8" },
  good: { text: "GOOD SHIFT", color: "#ffdc9b" },
  early: { text: "EARLY SHIFT", color: "#ff9c99" },
  late: { text: "LATE SHIFT", color: "#ff9c99" },
};

const show = (
  fx: Effects, title: string, detail: string, color: string, clockS: number, durationS: number,
): void => {
  fx.notice = { title, detail, color, untilS: clockS + durationS };
};

const between = (min: number, max: number): number => min + Math.random() * (max - min);

const burst = (fx: Effects, x: number, y: number, color: string, count: number, force: number): void => {
  for (let i = 0; i < count; i++) {
    const angle = between(0, Math.PI * 2);
    const speed = between(30, force);
    const life = between(0.18, 0.65);
    fx.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life, max: life, color,
      size: between(1.5, 4.5),
    });
  }
};

const onShift = (
  fx: Effects, shift: ShiftRecord, isPlayer: boolean, x: number, y: number, clockS: number,
): void => {
  const inWindow = shift.quality === "pinpoint" || shift.quality === "perfect";
  const color = SHIFT_COLOR[shift.quality];
  burst(fx, x, y, color, inWindow ? 35 : 14, inWindow ? 230 : 130);

  if (isPlayer) {
    if (!REDUCED_MOTION) fx.shake = SHAKE_PX;
    fx.sounds.push({ kind: "shift", clean: inWindow });
    show(fx, SHIFT_TITLE[shift.quality], `${shift.rpm} RPM · ${shift.score.toFixed(1)}%`, color, clockS, SHIFT_NOTICE_S);
  }
};

// Moves sparks and settles the shake. dt is page time since the last frame.
const animate = (fx: Effects, dt: number): void => {
  const drag = Math.exp(-dt * 2);
  for (const p of fx.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= drag;
    p.vy *= drag;
  }
  fx.particles = fx.particles.filter((p) => p.life > 0);
  fx.shake *= Math.exp(-dt * 12);
};

// Called once per frame, right after the race advances.
// ownVerdict false (live races): skip the race's own VICTORY/DEFEAT, the server's referee sends the real one.
export const updateEffects = (
  fx: Effects, run: RaceRun, playerIndex: number, layout: Layout, clockS: number, ownVerdict = true,
): void => {
  const dt = fx.lastClockS === null ? 0 : Math.min(0.05, Math.max(0, clockS - fx.lastClockS));
  fx.lastClockS = clockS;
  animate(fx, dt);

  const player = run.racers[playerIndex];
  if (!player) return;
  const { state } = player;
  const raceTime = raceTimeS(run);

  // 3… 2… 1…
  if (!run.green) {
    const count = Math.ceil(-raceTime);
    if (count > 0 && count !== fx.lastCountdown) {
      fx.lastCountdown = count;
      fx.sounds.push({ kind: "count" });
      if (!state.launch.locked) show(fx, String(count), "TAP TO LOCK LAUNCH RPM", "#fff", clockS, 1.2);
    }
  }

  // Lights out.
  if (run.green && !fx.sawGreen) {
    fx.sawGreen = true;
    fx.sounds.push({ kind: "go" });
  }

  // The player just locked their launch.
  if (state.launch.locked && !fx.sawLaunchLock) {
    fx.sawLaunchLock = true;
    fx.sounds.push({ kind: "lock" });
    const { lo, hi } = launchWindow(player.racer.driver);
    const ratio = state.launch.rpm / player.racer.driver.car.redlineRpm;
    const inWindow = ratio >= lo && ratio <= hi;
    show(fx, "LAUNCH LOCKED", `${Math.round(state.launch.rpm)} RPM`,
      inWindow ? "#5fffc0" : "#f0d09a", clockS, Math.max(0.5, -raceTime));
  }

  // Green light: the launch was judged.
  if (state.launchResult && !fx.sawLaunchResult) {
    fx.sawLaunchResult = true;
    const { quality, score } = state.launchResult;
    fx.sounds.push({ kind: "launch", perfect: quality === "perfect" });
    show(fx, LAUNCH_TITLE[quality], `+${score} PTS`, LAUNCH_COLOR[quality], clockS, 0.85);
  }

  // Every car: new shifts since last frame.
  run.racers.forEach((racer, i) => {
    const seen = fx.racers[i];
    if (!seen) return;
    const isPlayer = i === playerIndex;
    const x = laneX(isPlayer);
    const y = screenY(layout, racer.state.distanceM) + 44;
    for (const shift of racer.state.shifts.slice(seen.shiftsSeen)) {
      onShift(fx, shift, isPlayer, x, y, clockS);
      seen.flashUntilS = clockS + FLASH_S;
      if (!isPlayer) seen.call = { ...RIVAL_CALL[shift.quality], untilS: clockS + RIVAL_CALL_S };
    }
    seen.shiftsSeen = racer.state.shifts.length;
    if (seen.call && clockS > seen.call.untilS) seen.call = null;
  });

  // NOS fired.
  if (state.nos.used && !fx.sawNos) {
    fx.sawNos = true;
    fx.sounds.push({ kind: "nos" });
    show(fx, "NITROUS", "ONE SHOT • WATCH THE REDLINE", "#71e7ff", clockS, 0.75);
  }

  // Engine got too hot.
  if (state.heat >= OVERHEAT_HEAT && !fx.sawOverheat) {
    fx.sawOverheat = true;
    fx.sounds.push({ kind: "overheat" });
    show(fx, "OVERHEATING", "POWER LOSS • ENGINE DAMAGE", "#ff777e", clockS, 0.9);
  }

  // Gear went down: the player recovered an early shift.
  if (state.gear < fx.lastGear) {
    fx.sounds.push({ kind: "downshift" });
    show(fx, "DOWNSHIFT", `BACK TO G${state.gear}`, "#9fd2ff", clockS, 0.55);
  }
  fx.lastGear = state.gear;

  // Player crossed the line first and is waiting.
  if (state.finishTimeS !== null && !fx.sawFinish) {
    fx.sawFinish = true;
    fx.sounds.push({ kind: "finish" });
    show(fx, "FINISH!", "WAITING FOR RIVAL", "#fff", clockS, Infinity);
  }

  // Everyone is done: the verdict stays up until the next race.
  if (ownVerdict && isRaceOver(run) && !fx.sawRaceOver) onRaceOver(fx, run, playerIndex, clockS);

  if (fx.notice && clockS > fx.notice.untilS) fx.notice = null;
};

const onRaceOver = (fx: Effects, run: RaceRun, playerIndex: number, clockS: number): void => {
  const mine = run.racers[playerIndex]?.state.finishTimeS ?? Infinity;
  const theirs = Math.min(
    ...run.racers.filter((_, i) => i !== playerIndex).map((r) => r.state.finishTimeS ?? Infinity),
  );
  const won = mine < theirs;
  const gap = Math.abs(mine - theirs);
  const detail = Number.isFinite(gap) ? `${gap.toFixed(3)}s ${won ? "AHEAD" : "BEHIND"}` : "DID NOT FINISH";
  showVerdict(fx, { title: won ? "VICTORY" : "DEFEAT", detail, won }, clockS);
};

// The verdict over the track: stays up until the next race. Confetti on a win.
export type Verdict = { readonly title: string; readonly detail: string; readonly won: boolean };

export const showVerdict = (fx: Effects, verdict: Verdict, clockS: number): void => {
  fx.sawRaceOver = true;
  fx.sounds.push({ kind: "result", won: verdict.won });
  show(fx, verdict.title, verdict.detail, verdict.won ? "#60ffb9" : "#ff7186", clockS, Infinity);
  if (verdict.won) {
    for (let i = 0; i < 7; i++) {
      burst(fx, between(40, 400), between(70, 350), CONFETTI[i % CONFETTI.length] ?? "#fff", 28, 230);
    }
  }
};

export const isFlashing = (fx: Effects, racerIndex: number, clockS: number): boolean =>
  clockS < (fx.racers[racerIndex]?.flashUntilS ?? 0);