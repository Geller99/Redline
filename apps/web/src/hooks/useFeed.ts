import { useEffect } from "react";
import { create } from "zustand";
import type { Feed } from "@redline/shared";
import { fetchFeed } from "../live/api";

// The FEED tab's ON THE STRIP list and its counters, from GET /api/feed. (FOR YOU comes from usePresence.)
// Loaded when the tab opens, then refreshed every 20 s while it stays open.

const FEED_POLL_MS = 20_000;

type FeedState = {
  readonly feed: Feed | null; // null: not loaded yet
  readonly failed: boolean; // the last load didn't come back
  readonly load: () => Promise<void>;
};

export const useFeed = create<FeedState>()((set) => ({
  feed: null,
  failed: false,
  load: async () => {
    const res = await fetchFeed();
    // A failed refresh keeps the last good list on screen.
    set(res.ok ? { feed: res.value, failed: false } : { failed: true });
  },
}));

// Called by the FEED tab: load now, then keep it fresh until the tab closes.
export const useFeedPolling = (): void => {
  useEffect(() => {
    const { load } = useFeed.getState();
    void load();
    const id = setInterval(() => void load(), FEED_POLL_MS);
    return () => clearInterval(id);
  }, []);
};
