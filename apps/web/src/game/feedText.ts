import { isSeriesOver, wonSeries, type DailyMatchup, type Series, type Service } from "@redline/shared";
import type { FeedEntry } from "./feed";
import { carById } from "./races";
import { seconds } from "./reportFormat";

// What the trackside feed says. Pure functions: words only, never how they look.

const carName = (carId: string): string => carById(carId).displayName;

const REPAIR_TITLES: Record<Service, string> = {
  rebuild: "Engine rebuilt",
  patch: "Engine patched",
  newTires: "New tires fitted",
  usedTires: "Used tires fitted",
};

// The two lines the feed opens with, newest first, like V19.
export const openingFeed = (daily: DailyMatchup): readonly FeedEntry[] => [
  { title: "Daily matchup ready", detail: `${carName(daily.carId)} vs ${carName(daily.rivalCarId)}` },
  { title: "Trackside is open", detail: "Local race results · no live network" },
];

// "Series 1–0" mid-series; the money once it's decided. Same wording as V19.
export const seriesText = (series: Series): string => {
  const score = `${series.wins}–${series.losses}`;
  if (!isSeriesOver(series)) return `Series ${score}`;
  return wonSeries(series)
    ? `Series won ${score} · +${series.payout - series.entry} CR net`
    : `Series lost ${score} · −${series.entry} CR net`;
};

// "Corvette Z06 · 12.345s · Series won 2–1 · +50 CR net". Extras are whatever was at stake.
export const raceEntry = (
  won: boolean, carId: string, timeS: number | null, extras: readonly string[],
): FeedEntry => ({
  title: won ? "You won the race" : "Rival won the race",
  detail: [carName(carId), timeS === null ? "DNF" : seconds(timeS), ...extras].join(" · "),
  tone: won ? "good" : "bad", // green line for a win, red for a loss
});

// The daily's extras: what it paid, or that today's reward is already gone.
export const dailyExtras = (reward: number): readonly string[] =>
  ["Daily", reward > 0 ? `+${reward} CR` : "reward already claimed"];

export const repairEntry = (service: Service, carId: string, cost: number): FeedEntry => ({
  title: REPAIR_TITLES[service],
  detail: `${carName(carId)} · −${cost} CR`,
});

export const forfeitEntry = (entry: number): FeedEntry => ({
  title: "Series forfeited",
  detail: `Walked away · −${entry} CR entry lost`,
  tone: "bad",
});

export const REFUND_ENTRY: FeedEntry = {
  title: "Club stake",
  detail: "Out of credits · the club spotted you a fresh stake",
  tone: "warn",
};