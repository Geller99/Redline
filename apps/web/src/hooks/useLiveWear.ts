import { create } from "zustand";
import type { Wear } from "@redline/shared";

// The running race's wear, written by the race loop and read by the garage panel.
// Another Zustand store: the loop runs outside React, so it writes with useLiveWear.getState().
type LiveWear = {
  readonly wear: Wear | null; // null = no race running (or the bank already took it over)
  readonly show: (wear: Wear) => void;
  readonly clear: () => void;
};

// Same to one decimal place: not worth a re-render.
const sameTenth = (a: number, b: number): boolean => Math.round(a * 10) === Math.round(b * 10);

export const useLiveWear = create<LiveWear>()((set, get) => ({
  wear: null,
  // Called every frame; only stores a change you could actually see, so the garage
  // re-renders a few times per race instead of 60 times a second.
  show: (wear) => {
    const now = get().wear;
    if (now && sameTenth(now.engine, wear.engine) && sameTenth(now.tires, wear.tires)) return;
    set({ wear });
  },
  clear: () => set({ wear: null }),
}));