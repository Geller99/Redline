import { create } from "zustand";

// Each live racer's gear right now, by seat, for the room card ("G4"). Written by the race loop
// (outside React) with getState(); stores only when a gear actually changes.
type LiveGears = {
  readonly gears: readonly number[];
  readonly show: (gears: readonly number[]) => void;
  readonly clear: () => void;
};

export const useLiveGears = create<LiveGears>()((set, get) => ({
  gears: [],
  show: (gears) => {
    const now = get().gears;
    if (now.length === gears.length && now.every((g, i) => g === gears[i])) return; // same gears: no re-render
    set({ gears });
  },
  clear: () => set({ gears: [] }),
}));