import { OVERHEAT_HEAT, type LaunchQuality, type RaceRun, type ShiftQuality } from "@redline/shared";
import type { FeedEntry, FeedTone } from "./feed";

// Turns a race in progress into trackside lines: launches, shifts, nitrous, lead changes.
// Like effects.ts, it remembers what it already reported, so each event posts exactly once.

type RacerWatch = {
  launchSeen: boolean;
  shiftsSeen: number;
  nosSeen: boolean;
  finishSeen: boolean;
};

// Mutable on purpose: it's updated every frame, outside React.
export type FeedWatch = {
  racers: RacerWatch[];
  leader: "you" | "rival" | null; // who led at the last lead change
  lastGear: number; // the player's gear last frame, to catch downshifts
  overheatSeen: boolean;
};

export const createFeedWatch = (racerCount: number): FeedWatch => ({
  racers: Array.from({ length: racerCount }, () => ({
    launchSeen: false, shiftsSeen: 0, nosSeen: false, finishSeen: false,
  })),
  leader: null,
  lastGear: 1,
  overheatSeen: false,
});

const LEAD_MARGIN_M = 1; // a lead only counts past 1 m, so two cars side by side don't spam the feed
const MPS_TO_MPH = 2.23694;

type Line = { readonly text: string; readonly tone?: FeedTone };

const LAUNCH_LINES: Record<LaunchQuality, Line> = {
  perfect: { text: "Perfect launch", tone: "good" },
  wheelspin: { text: "Wheelspin off the line", tone: "bad" },
  bogged: { text: "Bogged the launch", tone: "warn" },
};

const SHIFT_LINES: Record<ShiftQuality, Line> = {
  pinpoint: { text: "Pinpoint shift", tone: "good" },
  perfect: { text: "Perfect shift", tone: "good" },
  good: { text: "Good shift" }, // plain: fine, but nothing to shout about
  early: { text: "Early shift", tone: "bad" },
  late: { text: "Late shift · over-rev", tone: "bad" },
};

const mph = (speedMps: number): number => Math.round(speedMps * MPS_TO_MPH);

// Everything new since the last frame, oldest first. Call once per frame while the race runs.
export const watchRace = (watch: FeedWatch, run: RaceRun, playerIndex: number): readonly FeedEntry[] => {
  const lines: FeedEntry[] = [];

  run.racers.forEach((racer, i) => {
    const seen = watch.racers[i];
    if (!seen) return;
    const you = i === playerIndex;
    const who = you ? "" : "Rival · "; // rival lines say so up front
    const { state } = racer;

    // Green light: how each car got off the line.
    if (state.launchResult && !seen.launchSeen) {
      seen.launchSeen = true;
      const line = LAUNCH_LINES[state.launchResult.quality];
      lines.push({
        title: who + line.text,
        detail: `${Math.round(state.launch.rpm)} RPM · +${state.launchResult.score} pts`,
        tone: you ? line.tone : "rival",
      });
    }

    // Every shift either car made since last frame.
    for (const shift of state.shifts.slice(seen.shiftsSeen)) {
      const line = SHIFT_LINES[shift.quality];
      lines.push({
        title: `${who}G${shift.fromGear}→${shift.fromGear + 1} · ${line.text}`,
        detail: `${shift.rpm} RPM · ${shift.score.toFixed(1)}%`,
        tone: you ? line.tone : "rival",
      });
    }
    seen.shiftsSeen = state.shifts.length;

    // The one shot of nitrous.
    if (state.nos.used && !seen.nosSeen) {
      seen.nosSeen = true;
      const left = Math.max(0, Math.round(run.setup.finishM - state.distanceM));
      lines.push({
        title: you ? "Nitrous fired" : "Rival hit the nitrous",
        detail: `${mph(state.speedMps)} mph · ${left} m to go`,
        tone: you ? "warn" : "rival",
      });
    }

    // The rival crossing first is news; your own finish is posted by the session with the result.
    if (!you && state.finishTimeS !== null && !seen.finishSeen) {
      seen.finishSeen = true;
      lines.push({ title: "Rival crossed the line", detail: `${state.finishTimeS.toFixed(3)}s`, tone: "rival" });
    }
  });

  const player = run.racers[playerIndex]?.state;
  const rival = run.racers.find((_, i) => i !== playerIndex)?.state;
  if (!player) return lines;

  // Downshift: the player saved an early shift.
  if (player.gear < watch.lastGear) {
    lines.push({ title: `Downshift to G${player.gear}`, detail: "Saved the early shift", tone: "good" });
  }
  watch.lastGear = player.gear;

  // Engine ran too hot.
  if (player.heat >= OVERHEAT_HEAT && !watch.overheatSeen) {
    watch.overheatSeen = true;
    lines.push({ title: "Engine overheating", detail: "Power loss · engine damage", tone: "bad" });
  }

  // Lead changes, once the race is green and someone is clearly ahead.
  if (run.green && rival) {
    const gap = player.distanceM - rival.distanceM;
    const leader = gap >= LEAD_MARGIN_M ? "you" : gap <= -LEAD_MARGIN_M ? "rival" : null;
    if (leader && leader !== watch.leader) {
      watch.leader = leader;
      lines.push({
        title: leader === "you" ? "You take the lead" : "Rival takes the lead",
        detail: `${Math.abs(gap).toFixed(1)} m · ${mph(player.speedMps)} mph`,
        tone: leader === "you" ? "good" : "rival",
      });
    }
  }

  return lines;
};