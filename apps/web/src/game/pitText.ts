import { payoutFor, type Series } from "@redline/shared";
import { FORMAT_LABELS, type RaceConfig } from "./races";

// The one-line "what's at stake" under the phone pit sheet's tiles.
export const stakesSummary = (config: RaceConfig, running: Series | null, daily: boolean): string => {
  if (daily) return "Daily · free entry · up to 150 CR";
  if (running) return `${FORMAT_LABELS[running.format]} · ${running.wins}–${running.losses} · ${running.payout} CR to win`;
  if (config.format === "practice") return "Practice · free";
  return `${FORMAT_LABELS[config.format]} · ${config.entry} CR to win ${payoutFor(config.entry, config.difficulty)}`;
};

// The big button's label.
export const startLabel = (running: Series | null, daily: boolean): string =>
  daily ? "START DAILY" : running ? "NEXT RACE" : "START RACE";