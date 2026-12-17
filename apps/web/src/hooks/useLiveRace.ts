import { create } from "zustand";
import type { Wear } from "@redline/shared";

// The race in progress, as the garage panel should show it: wear so far and engine temp.
// Written by the race loop (outside React) with useLiveRace.getState(), read by the garage.
// Was useLiveWear; renamed now that it carries heat too.
type LiveRace = {
  readonly wear: Wear | null; // null = no race running (or the bank already took it over)
  readonly heat: number | null; // engine temp 0–100; null = no race running
  readonly show: (wear: Wear, heat: number) => void;
  readonly clear: () => void;
};

// Same to one decimal place: not worth a re-render.
const sameTenth = (a: number, b: number): boolean => Math.round(a * 10) === Math.round(b * 10);

export const useLiveRace = create<LiveRace>()((set, get) => ({
  wear: null,
  heat: null,
  // Called every frame; only stores a change you could actually see, so the garage
  // re-renders a few dozen times per race instead of 60 times a second.
  show: (wear, heat) => {
    const now = get();
    const wearSame = now.wear !== null && sameTenth(now.wear.engine, wear.engine) && sameTenth(now.wear.tires, wear.tires);
    const heatSame = now.heat !== null && Math.round(now.heat) === Math.round(heat); // whole degrees are enough
    if (wearSame && heatSame) return;
    set({ wear, heat });
  },
  clear: () => set({ wear: null, heat: null }),
}));