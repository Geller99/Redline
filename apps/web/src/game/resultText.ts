import {
  dailyAccuracy,
  dailyReward,
  isSeriesOver,
  wonSeries,
  type Series,
} from "@redline/shared";
import type { RaceReport } from "./report";
import { FORMAT_LABELS, type RaceConfig } from "./races";

// Text for the phone results sheet. Pure functions: what to say, never how it looks.

export const marginText = (report: RaceReport): string => {
  if (report.rivalTimeS === null) return "RIVAL DID NOT FINISH";
  const gap = Math.abs(report.timeS - report.rivalTimeS).toFixed(3);
  return `${gap}s ${report.won ? "AHEAD" : "BEHIND"}`;
};

export type MoneyLine = {
  readonly amount: string | null; // "+25 CR NET"; null mid-series, when nothing has been paid yet
  readonly detail: string; // "SERIES WON · 2–1"
  readonly tone: "gain" | "loss" | "neutral";
};

const score = (series: Series): string => `${series.wins}–${series.losses}`;

// What this race did to your wallet. Null for practice: nothing was at stake.
export const moneyLine = (
  config: RaceConfig, series: Series | null, daily: boolean, report: RaceReport,
): MoneyLine | null => {
  if (daily) {
    const accuracy = dailyAccuracy(report.shifts.map((s) => s.score), report.launch?.score ?? 0);
    return { amount: `+${dailyReward(accuracy, report.won)} CR`, detail: "DAILY REWARD", tone: "gain" };
  }
  if (config.format === "practice" || !series) return null;
  if (!isSeriesOver(series)) {
    return { amount: null, detail: `${FORMAT_LABELS[series.format].toUpperCase()} · ${score(series)}`, tone: "neutral" };
  }
  return wonSeries(series)
    ? { amount: `+${series.payout - series.entry} CR NET`, detail: `SERIES WON · ${score(series)}`, tone: "gain" }
    : { amount: `−${series.entry} CR`, detail: `SERIES LOST · ${score(series)}`, tone: "loss" };
};

// The big button: carry on the series, or go again.
export const againLabel = (config: RaceConfig, running: Series | null, daily: boolean): string => {
  if (daily) return "CONTINUE";
  if (running) return "NEXT RACE";
  return config.format === "practice" ? "RACE AGAIN" : `NEW SERIES · ${config.entry} CR`;
};