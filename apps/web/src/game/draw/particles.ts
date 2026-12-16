import type { Particle } from "../effects";

export const drawParticles = (ctx: CanvasRenderingContext2D, particles: readonly Particle[]): void => {
  for (const p of particles) {
    ctx.globalAlpha = Math.min(1, Math.max(0, p.life / p.max));
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size * 1.5);
  }
  ctx.globalAlpha = 1;
};