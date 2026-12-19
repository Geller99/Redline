import { ImageResponse } from "workers-og";
import { CARD_H, CARD_W, RANK_COLORS, escapeHtml, roster, type Rank } from "@redline/shared";

// The per-link preview cards (OgInvite, OgBest, OgProfile), drawn at the edge: HTML in, a 1200 × 630 PNG out
// (workers-og: satori lays it out, resvg paints it). Satori knows only flexbox, so every box is display:flex,
// and only inline styles. Fonts are fetched from Google Fonts once per Worker instance.

type Font = { name: string; data: ArrayBuffer; weight: 700 | 800 | 900; style: "normal" | "italic" };

// Google Fonts answers a plain request (no browser User-Agent) with TrueType files, which satori can read.
const loadFont = async (family: string, axis: string, weight: Font["weight"], style: Font["style"]): Promise<Font> => {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:${axis}`)).text();
  const url = /src: url\(([^)]+)\) format\('(?:opentype|truetype)'\)/.exec(css)?.[1];
  if (!url) throw new Error(`No TrueType file for ${family}`);
  return { name: family, data: await (await fetch(url)).arrayBuffer(), weight, style };
};

let fonts: Promise<Font[]> | null = null;
const cardFonts = (): Promise<Font[]> => {
  fonts ??= Promise.all([
    loadFont("Inter", "ital,wght@1,900", 900, "italic"), // headlines, the logo
    loadFont("Inter", "wght@700", 700, "normal"), // body
    loadFont("JetBrains Mono", "wght@800", 800, "normal"), // times, the address
  ]).catch((err: unknown) => {
    fonts = null; // try again on the next card
    throw err;
  });
  return fonts;
};

// ── The pieces every card shares ──

const LOGO = (px: number) =>
  `<div style="display:flex;font-family:Inter;font-style:italic;font-weight:900;font-size:${px}px;letter-spacing:-1.5px"><span>RED</span><span style="color:#ff526b">LINE</span></div>`;

const tag = (text: string, color: string, border: string, background: string) =>
  `<div style="display:flex;align-items:center;padding:7px 14px;border-radius:30px;border:2px solid ${border};background:${background};color:${color};font-size:17px;font-weight:700;letter-spacing:2px">${text}</div>`;

// The steering-wheel badge, as rings (satori draws boxes, not this app's SVG).
const badge = (rank: Rank, px: number) => {
  const c = RANK_COLORS[rank];
  return `<div style="display:flex;box-sizing:border-box;width:${px}px;height:${px}px;border-radius:${px / 2}px;border:${Math.round(px / 10)}px solid ${c};background:#0b111b;align-items:center;justify-content:center"><div style="display:flex;width:${Math.round(px / 3)}px;height:${Math.round(px / 3)}px;border-radius:${px / 6}px;background:${c}"></div></div>`;
};

const car = (left: number, top: number, color: string, label: string, ghost = false) =>
  `<div style="display:flex;position:absolute;left:${left}px;top:${top}px;width:72px;height:128px;border-radius:12px;align-items:center;justify-content:center;font-size:15px;font-weight:700;letter-spacing:1px;color:#302b1e;background:${color};${ghost ? "opacity:0.6;border:3px dashed #f5f7ff;" : ""}">${label}</div>`;

const finishLine = (top: number) =>
  `<div style="display:flex;position:absolute;left:0;right:0;top:${top}px;height:10px;background:repeating-linear-gradient(90deg,#f5f7ff 0px,#f5f7ff 14px,#111111 14px,#111111 28px)"></div>`;

// The two lanes on the right, seen from above, with whatever cars the card needs.
const lanes = (inside: string) =>
  `<div style="display:flex;position:absolute;top:0;bottom:0;right:70px;width:300px;background:#292d35;border-left:4px solid #dbe3f4;border-right:4px solid #dbe3f4">${inside}</div>
   <div style="display:flex;position:absolute;top:0;bottom:0;right:0;width:520px;background:linear-gradient(90deg,#0e1622 0%,rgba(14,22,34,0) 32%)"></div>`;

const frame = (head: string, main: string, address: string, track: string) =>
  `<div style="display:flex;position:relative;width:${CARD_W}px;height:${CARD_H}px;background:#0e1622;color:#f5f7ff;font-family:Inter">
     ${lanes(track)}
     <div style="display:flex;position:relative;flex-direction:column;justify-content:space-between;width:760px;padding:56px 0 52px 72px">
       <div style="display:flex;align-items:center;gap:18px">${LOGO(40)}${head}</div>
       ${main}
       <div style="display:flex;font-family:'JetBrains Mono';font-size:22px;color:#8c9db5">${escapeHtml(address)}</div>
     </div>
   </div>`;

const carName = (carId: string): string => roster.find((c) => c.id === carId)?.displayName ?? carId;

// ── The three cards ──

// OgInvite: "HAVOC wants a race." with the room's terms.
export const inviteCard = (host: string, rank: Rank | null, code: string, chips: readonly string[]): string =>
  frame(
    tag("● LIVE · PRIVATE MATCH", "#ffd4dc", "#c4485a", "#351c2a"),
    `<div style="display:flex;flex-direction:column;gap:14px">
       <div style="display:flex;align-items:center;gap:16px">${rank ? badge(rank, 54) : ""}<div style="display:flex;font-style:italic;font-weight:900;font-size:118px;letter-spacing:-4px;line-height:1">${escapeHtml(host)}</div></div>
       <div style="display:flex;font-style:italic;font-weight:900;font-size:50px;letter-spacing:-1.5px">wants a race.</div>
       <div style="display:flex;gap:10px;margin-top:14px">${chips.map((c) => `<div style="display:flex;padding:9px 16px;border-radius:9px;background:#243044;border:2px solid #3a4a62;font-size:22px;font-weight:700;letter-spacing:1.5px">${escapeHtml(c)}</div>`).join("")}</div>
       <div style="display:flex;font-size:24px;color:#b4c0d4;margin-top:8px">Tap to join room ${code}. No download.</div>
     </div>`,
    `redlineruns.com/j/${code}`,
    car(194, 400, "#dfc64d", escapeHtml(host.toUpperCase()).slice(0, 8)) + car(34, 400, "#57dfff", "YOU?"),
  );

// OgBest: "HAVOC'S BEST ¼ · 6.412 · Think you're faster? Beat my run."
export const bestCard = (owner: string, rank: Rank, timeS: number, carId: string): string =>
  frame(
    tag("BEAT MY RUN", "#ffd4dc", "#c4485a", "#351c2a"),
    `<div style="display:flex;flex-direction:column;gap:6px">
       <div style="display:flex;font-style:italic;font-weight:900;font-size:42px;letter-spacing:-1px;color:#c8d4e5">${escapeHtml(owner.toUpperCase())}'S BEST ¼</div>
       <div style="display:flex;font-family:'JetBrains Mono';font-size:170px;letter-spacing:-6px;line-height:1">${timeS.toFixed(3)}</div>
       <div style="display:flex;align-items:center;gap:12px;margin-top:6px">${badge(rank, 40)}<div style="display:flex;font-size:22px;font-weight:700;letter-spacing:1.5px;color:${RANK_COLORS[rank]}">${rank}</div><div style="display:flex;font-size:22px;font-weight:700;letter-spacing:1.5px;color:#8c9db5">· ${escapeHtml(carName(carId).toUpperCase())}</div></div>
       <div style="display:flex;font-style:italic;font-weight:900;font-size:40px;letter-spacing:-1px;margin-top:18px">Think you're faster?&nbsp;<span style="color:#ff526b">Beat my run.</span></div>
     </div>`,
    `redlineruns.com/bmr/${owner.toLowerCase()}`,
    finishLine(110) + car(194, 250, "#dfc64d", escapeHtml(owner.toUpperCase()).slice(0, 8)) + car(34, 330, "rgba(223,198,77,0.42)", "YOU?", true),
  );

// OgProfile: the time-slip card, big.
export const profileCard = (
  name: string, rank: Rank, followers: number, stats: readonly (readonly [string, string, string?])[],
): string => {
  const stat = ([label, value, color]: readonly [string, string, string?]) =>
    `<div style="display:flex;flex-direction:column;gap:6px;width:132px"><div style="display:flex;font-family:'JetBrains Mono';font-size:16px;letter-spacing:2px;color:#7f8ea8">${label}</div><div style="display:flex;font-family:'JetBrains Mono';font-size:38px;color:${color ?? "#f5f7ff"}">${escapeHtml(value)}</div></div>`;
  return frame(
    tag("DRIVER", "#c8d4e5", "#44546e", "#1b2433"),
    `<div style="display:flex;flex-direction:column;gap:22px">
       <div style="display:flex;flex-direction:column;gap:22px;padding:30px 34px;background:#0f1520;border:2px solid #2f3b4f;border-radius:20px;width:640px">
         <div style="display:flex;align-items:center;justify-content:space-between">
           <div style="display:flex;font-style:italic;font-weight:900;font-size:96px;letter-spacing:-3px;line-height:1">${escapeHtml(name.toUpperCase())}</div>
           <div style="display:flex;align-items:center;gap:12px">${badge(rank, 52)}<div style="display:flex;flex-direction:column"><div style="display:flex;font-size:22px;font-weight:700;letter-spacing:1.5px;color:${RANK_COLORS[rank]}">${rank}</div><div style="display:flex;font-family:'JetBrains Mono';font-size:16px;color:#8c9db5">${followers} FOLLOWERS</div></div></div>
         </div>
         <div style="display:flex;border-top:2px dashed #3e4c63"></div>
         <div style="display:flex;justify-content:space-between">${stats.map(stat).join("")}</div>
       </div>
       <div style="display:flex;font-style:italic;font-weight:900;font-size:36px;letter-spacing:-1px">Race me on&nbsp;<span style="color:#ff526b">REDLINE</span>.</div>
     </div>`,
    `redlineruns.com/p/${name.toLowerCase()}`,
    finishLine(90) + car(114, 200, "#dfc64d", escapeHtml(name.toUpperCase()).slice(0, 8)),
  );
};

// A card's HTML → the PNG, kept by browsers and platforms for an hour (a changed card gets a new address).
export const renderCard = async (html: string): Promise<Response> =>
  new ImageResponse(html, {
    width: CARD_W,
    height: CARD_H,
    fonts: await cardFonts(),
    headers: { "cache-control": "public, max-age=3600" },
  });
