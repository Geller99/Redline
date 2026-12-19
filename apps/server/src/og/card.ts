import { ImageResponse } from "workers-og";
import { CARD_H, CARD_W } from "@redline/shared";

// The per-link preview cards, drawn at the edge on top of the night-race art (public/og/art-N.jpg, ten paint pairs: two cars,
// wet road, the left side dark for words). HTML in, a 1200 × 630 PNG out (workers-og: satori lays it out,
// resvg paints it). Satori rules: flexbox only, inline styles, and no HTML entities (they print as text),
// so every word here is plain text and every name is cleaned to letters, digits and _.
// Few numbers: the time on the road, and on Beat My Run the car's horsepower and how clean the run was.

type Font = { name: string; data: ArrayBuffer; weight: 700 | 900; style: "normal" | "italic" };

// Google Fonts answers a plain request (no browser User-Agent) with TrueType files, which satori can read.
const loadFont = async (axis: string, weight: Font["weight"], style: Font["style"]): Promise<Font> => {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Inter:${axis}`)).text();
  const url = /src: url\(([^)]+)\) format\('(?:opentype|truetype)'\)/.exec(css)?.[1];
  if (!url) throw new Error("No TrueType file for Inter");
  return { name: "Inter", data: await (await fetch(url)).arrayBuffer(), weight, style };
};

let fonts: Promise<Font[]> | null = null;
const cardFonts = (): Promise<Font[]> => {
  fonts ??= Promise.all([loadFont("ital,wght@1,900", 900, "italic"), loadFont("wght@700", 700, "normal")]).catch((err: unknown) => {
    fonts = null; // try again on the next card
    throw err;
  });
  return fonts;
};

// Driver names are already letters, digits and _; this keeps it that way whatever arrives.
const clean = (name: string): string => name.replace(/[^A-Za-z0-9_]/g, "").slice(0, 12);

// Where the two cars sit in the art (1200 × 630): the silver car is "You", the red car is theirs.
const SILVER = { x: 740, top: 250 };
const RED = { x: 1006, top: 118 };

// ── The pieces ──

// The art, filling the card.
const art = (src: string) => `<img src="${src}" width="${CARD_W}" height="${CARD_H}" style="position:absolute;left:0;top:0" />`;

// "/// REDLINE" with a line under it, on the dark left side. extra: anything under the line (BMR's spec).
const brand = (line: string, size: number, top = 150, extra = "") =>
  `<div style="display:flex;flex-direction:column;position:absolute;left:84px;top:${top}px;width:600px">
     <div style="display:flex;font-family:Inter;font-style:italic;font-weight:900;font-size:64px;line-height:1;color:#ff1f33;letter-spacing:-4px;margin-left:8px">///</div>
     <div style="display:flex;font-family:Inter;font-style:italic;font-weight:900;font-size:132px;line-height:1;letter-spacing:-6px;margin-top:6px">
       <span style="color:#ffffff">RED</span><span style="color:#ff1f33">LINE</span>
     </div>
     <div style="display:flex;font-family:Inter;font-style:italic;font-weight:900;font-size:${size}px;line-height:1.05;letter-spacing:-1px;color:#ffffff;margin-top:14px">${line}</div>
     ${extra}
   </div>`;

// Text from the roster (car and engine names): letters, digits and a few marks, nothing satori could misread.
const plain = (s: string): string => s.replace(/[^A-Za-z0-9 .\-áé]/g, "").slice(0, 34);

export type RunSpec = { readonly car: string; readonly engine: string; readonly hp: number | null; readonly accuracy: number | null };

// One stat: a big number with its unit, a small label under it.
const stat = (value: string, unit: string, label: string) =>
  `<div style="display:flex;flex-direction:column">
     <div style="display:flex;align-items:flex-end;font-family:Inter;line-height:1">
       <span style="font-style:italic;font-weight:900;font-size:50px;letter-spacing:-2px;color:#ffffff">${value}</span>
       <span style="font-weight:700;font-size:22px;color:#ff1f33;margin-left:6px;margin-bottom:5px">${unit}</span>
     </div>
     <div style="display:flex;font-family:Inter;font-weight:700;font-size:15px;letter-spacing:3px;color:#7d828e;margin-top:10px">${label}</div>
   </div>`;

// Under BEAT MY RUN: a short red rule, the car and its engine, then horsepower and shift accuracy side by side.
const specBlock = (spec: RunSpec) => {
  const stats = [
    spec.hp === null ? "" : stat(String(spec.hp), "HP", "HORSEPOWER"),
    spec.accuracy === null ? "" : stat(String(spec.accuracy), "%", "SHIFT ACCURACY"),
  ].filter((s) => s !== "");
  const row = stats.join(`<div style="display:flex;width:1px;height:62px;background:rgba(255,255,255,0.16);margin:0 34px"></div>`);
  return `<div style="display:flex;width:56px;height:4px;background:#ff1f33;margin-top:30px"></div>
     <div style="display:flex;font-family:Inter;font-weight:700;font-size:30px;line-height:1;color:#ffffff;margin-top:24px">${plain(spec.car)}</div>
     <div style="display:flex;font-family:Inter;font-weight:700;font-size:20px;line-height:1;letter-spacing:1px;color:#7d828e;margin-top:10px">${plain(spec.engine).toUpperCase()}</div>
     ${row === "" ? "" : `<div style="display:flex;align-items:center;margin-top:28px">${row}</div>`}`;
};

// A name tag over a car, pointing down at it.
const tag = (label: string, centerX: number, carTop: number) => {
  const w = Math.max(116, 34 + label.length * 21);
  return `<div style="display:flex;flex-direction:column;align-items:center;position:absolute;left:${centerX - w / 2}px;top:${carTop - 74}px;width:${w}px">
     <div style="display:flex;justify-content:center;width:${w}px;padding:10px 0 11px;border-radius:16px;background:rgba(12,12,14,0.86);border:1px solid rgba(255,255,255,0.14);font-family:Inter;font-weight:700;font-size:32px;line-height:1;color:#ffffff">${label}</div>
     <div style="display:flex;width:16px;height:16px;margin-top:-9px;background:rgba(12,12,14,0.86);transform:rotate(45deg)"></div>
   </div>`;
};

// The time, painted on the road in their lane, like a number on a drag strip: "6.858s".
const roadTime = (timeS: number) =>
  `<div style="display:flex;align-items:baseline;position:absolute;left:${RED.x - 190}px;top:452px;width:320px;justify-content:center;font-family:Inter;font-style:italic;font-weight:900;font-size:92px;letter-spacing:-4px;color:rgba(232,234,240,0.9);transform:rotate(-6deg)">${timeS.toFixed(3)}<span style="font-size:54px;letter-spacing:0;margin-left:6px">s</span></div>`; // the s smaller, like a unit

const card = (inside: string) =>
  `<div style="display:flex;position:relative;width:${CARD_W}px;height:${CARD_H}px;background:#08090c;color:#ffffff">${inside}</div>`;

// ── The three cards ──

// /j/CODE: "HAVOC wants a race." You in silver, them in red.
export const inviteCard = (artSrc: string, host: string): string =>
  card(art(artSrc) + brand(`${clean(host)} wants a race.`, 52) + tag("You", SILVER.x, SILVER.top) + tag(clean(host), RED.x, RED.top));

// /bmr/name: BEAT MY RUN with the car that did it, and the time to beat on the road.
export const bestCard = (artSrc: string, owner: string, timeS: number, spec: RunSpec): string =>
  card(art(artSrc) + brand("BEAT MY RUN", 58, 58, specBlock(spec)) + tag("You", SILVER.x, SILVER.top) + tag(clean(owner), RED.x, RED.top) + roadTime(timeS));

// /p/name: their name under the logo, their best on the road if they have one.
export const profileCard = (artSrc: string, name: string, bestS: number | null): string =>
  card(art(artSrc) + brand(`${clean(name)}. Line it up.`, 52) + tag(clean(name), RED.x, RED.top) + (bestS === null ? "" : roadTime(bestS)));

// A card's HTML → the PNG, kept by browsers and platforms for an hour (a changed card gets a new address).
export const renderCard = async (html: string): Promise<Response> =>
  new ImageResponse(html, {
    width: CARD_W,
    height: CARD_H,
    fonts: await cardFonts(),
    headers: { "cache-control": "public, max-age=3600" },
  });
