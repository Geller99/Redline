import { PX_PER_M, WORLD_W, box } from "./primitives";

export const drawRoad = (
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