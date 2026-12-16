import type { Notice } from "../effects";
import { isNarrow, type Screen } from "./screen";

export const drawNotice = (ctx: CanvasRenderingContext2D, notice: Notice, screen: Screen): void => {
  const x = screen.width / 2;
  const titleSize = isNarrow(screen) ? 26 : 37;
  const top = isNarrow(screen) ? 53 : 56;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.letterSpacing = "-1.7px";
  ctx.shadowColor = "#000";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 3;
  ctx.font = `italic 900 ${titleSize}px system-ui`;
  ctx.fillStyle = notice.color;
  ctx.fillText(notice.title, x, top);
  ctx.letterSpacing = "1px";
  ctx.shadowBlur = 8;
  ctx.font = "800 10px system-ui";
  ctx.fillStyle = "#e1e7f3";
  ctx.fillText(notice.detail, x, top + titleSize + 6);
  ctx.restore();
};