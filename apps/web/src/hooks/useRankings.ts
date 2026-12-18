import { useEffect } from "react";
import { create } from "zustand";
import type { RankingDistance, Rankings } from "@redline/shared";
import { fetchRankings } from "../live/api";

// RANKINGS: QUICKEST TODAY at the distance picked (¼ mile first). "Updated live" = reloaded every 15 s
// while the tab is open, and straight away when you switch distance.

const RANKINGS_POLL_MS = 15_000;

type RankingsState = {
  readonly distance: RankingDistance;
  readonly rankings: Rankings | null; // null: not loaded yet (or switching distance)
  readonly failed: boolean;
  readonly setDistance: (distance: RankingDistance) => void;
  readonly load: () => Promise<void>;
};

export const useRankings = create<RankingsState>()((set, get) => ({
  distance: "quarter",
  rankings: null,
  failed: false,

  setDistance: (distance) => {
    if (distance === get().distance) return;
    set({ distance, rankings: null });
    void get().load();
  },

  load: async () => {
    const asked = get().distance;
    const res = await fetchRankings(asked);
    if (get().distance !== asked) return; // switched distance while this was out: its own load is coming
    set(res.ok ? { rankings: res.value, failed: false } : { failed: true });
  },
}));

// Called by the RANKINGS tab: load now, then keep it fresh until the tab closes.
export const useRankingsPolling = (): void => {
  useEffect(() => {
    const { load } = useRankings.getState();
    void load();
    const id = setInterval(() => void load(), RANKINGS_POLL_MS);
    return () => clearInterval(id);
  }, []);
};
