import type { LaunchQuality } from "@redline/shared";
import { DISTANCES } from "./races";

// How the race report says things. Pure text, no React.

export const LAUNCH_LABELS: Record<LaunchQuality, string> = {
  perfect: "PERFECT LAUNCH",
  wheelspin: "WHEELSPIN",
  bogged: "BOGGED LAUNCH",
};

export const seconds = (s: number): string => `${s.toFixed(3)}s`;

export const distanceLabel = (meters: number): string =>
  (DISTANCES.find((d) => Math.abs(d.meters - meters) < 1)?.label ?? `${Math.round(meters)} m`).toUpperCase();

// Early shows as −, late as +, like V19.
export const offByText = (offBy: number): string => `${offBy < 0 ? "−" : "+"}${Math.abs(offBy)} RPM`;