import { roster, type BestNotice, type BestRun, type RaceReplay, type RunCheck } from "@redline/shared";
import { DISTANCES } from "./races";
import { slipTime } from "./socialText";

// How Beat My Best and feed replays say things. Pure text, no React.

export const carName = (carId: string): string => roster.find((c) => c.id === carId)?.displayName ?? carId;
const distanceName = (meters: number): string => DISTANCES.find((d) => Math.abs(d.meters - meters) < 1)?.label ?? `${Math.round(meters)} m`;

// The pill over the track: "BEAT MY BEST · HAVOC 6.412"
export const bestPill = (best: BestRun): string => `BEAT MY BEST · ${best.ownerName.toUpperCase()} ${slipTime(best.timeS)}`;

// "BEAT HAVOC'S BEST": the box's head
export const bestHead = (name: string): string => `BEAT ${name.toUpperCase()}'S BEST`;

// Under the name on the run card: "Corvette Z06 · ¼ mile" (someone's) or "Corvette Z06 · live race · Dec 17" (yours)
export const runCardLine = (best: BestRun, yours: boolean): string =>
  yours
    ? `${carName(best.carId)} · live race · ${new Date(best.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
    : `${carName(best.carId)} · ${distanceName(best.finishM)}`;

// The result screen: VICTORY / DEFEAT, then "0.032s AHEAD OF HAVOC'S BEST"
export const bestResultText = (check: RunCheck, ownerName: string) => {
  const owner = `${ownerName.toUpperCase()}'S BEST`;
  if (check.timeS === null || check.marginS === null) return { title: "DEFEAT", tone: "loss", time: "DNF", gap: `DIDN'T FINISH · ${owner} STANDS` } as const;
  return {
    title: check.beat ? "VICTORY" : "DEFEAT",
    tone: check.beat ? "win" : "loss",
    time: `${check.timeS.toFixed(3)}s`,
    gap: `${Math.abs(check.marginS).toFixed(3)}s ${check.marginS > 0 ? "AHEAD OF" : check.marginS < 0 ? "BEHIND" : "LEVEL WITH"} ${owner}`,
  } as const;
};

// The line under it: "94% SHIFT ACCURACY · HAVOC SEES IT" (not when it's your own best)
export const bestResultLine = (accuracy: number | null, ownerName: string, yours: boolean): string =>
  [accuracy === null ? null : `${Math.round(accuracy)}% SHIFT ACCURACY`, yours ? "NO WEAR" : `${ownerName.toUpperCase()} SEES IT`].filter(Boolean).join(" · ");

// FOR YOU: "Kay beat your best" / "Lee missed your best", then "6.380 s · by 0.032 s · Mustang GT"
export const noticeHead = (n: BestNotice): string => `${n.fromName} ${n.beat ? "beat" : "missed"} your best`;
export const noticeDetail = (n: BestNotice): string => {
  if (n.timeS === null || n.marginS === null) return `Didn't finish · ${carName(n.carId)}`;
  const gap = Math.abs(n.marginS).toFixed(3);
  return n.beat ? `${n.timeS.toFixed(3)} s · by ${gap} s · ${carName(n.carId)}` : `${n.timeS.toFixed(3)} s · ${gap} s short · ${carName(n.carId)}`;
};

// FeedEvent: the pill "▶ REPLAY · VIPER VS GHOST", the head "¼ MILE · 2M AGO", and each driver's line
export const replayPill = (replay: RaceReplay): string =>
  `▶ REPLAY · ${replay.drivers[0].driver.name.toUpperCase()} VS ${replay.drivers[1].driver.name.toUpperCase()}`;
export const replayWhen = (replay: RaceReplay, ago: string): string => `${distanceName(replay.finishM).toUpperCase()} · ${ago.toUpperCase()}`;
export const replayDriverLine = (replay: RaceReplay, seat: 0 | 1, winner: boolean): string => {
  const d = replay.drivers[seat];
  return [carName(d.carId), d.timeS === null ? "DNF" : `${d.timeS.toFixed(3)} s`, winner ? "WINNER" : null].filter(Boolean).join(" · ");
};
