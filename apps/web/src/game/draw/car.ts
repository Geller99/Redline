import type { BodyStyle } from "@redline/shared";
import { box, type RunningRacer } from "./primitives";

const BODY_SCALE: Record<BodyStyle, readonly [number, number]> = {
  coupe: [1, 1],
  muscle: [1.09, 1.04],
  hatch: [0.94, 0.88],
};

export const drawCar = (
  ctx: CanvasRenderingContext2D,
  r: RunningRacer,
  x: number,
  y: number,
  isPlayer: boolean,
  clockS: number,
  flashing: boolean, // true for a moment right after a shift
  label?: string, // the name over the car at the finish (default YOU / RIVAL)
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

  // Shadow
  ctx.fillStyle = "#0007";
  ctx.beginPath();
  ctx.ellipse(4, 7, 34, 56, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glow halo in the car's color right after a shift
  if (flashing) {
    const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, 65);
    halo.addColorStop(0, `${color}66`);
    halo.addColorStop(1, `${color}00`);
    ctx.fillStyle = halo;
    ctx.fillRect(-65, -65, 130, 130);
  }

  // Tires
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

  // Exhaust flames: blue on NOS, orange after a shift
  const nos = state.nos.leftS > 0;
  if (nos || flashing || state.boost > 0.1) {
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
    ctx.fillText(label ?? (isPlayer ? "YOU" : "RIVAL"), 0, -65);
  }
  ctx.restore();
};