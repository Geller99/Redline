import { create } from "zustand";
import { useLiveMode } from "./useLiveMode";

// Which drawer tab is open: RACE · FEED · PROFILE · RANKINGS. The tabs only exist with LIVE on and
// signed in, and they always open on RACE: switching LIVE on puts you back there.

export type TabId = "race" | "feed" | "profile" | "rankings";

export const TABS: readonly { readonly id: TabId; readonly label: string }[] = [
  { id: "race", label: "RACE" },
  { id: "feed", label: "FEED" },
  { id: "profile", label: "PROFILE" },
  { id: "rankings", label: "RANKINGS" },
];

type TabsState = {
  readonly tab: TabId;
  readonly feedSeenAt: number; // when you last looked at FOR YOU: beats since then light the FEED badge
  readonly setTab: (tab: TabId) => void;
  readonly markFeedSeen: () => void;
};

const SEEN_KEY = "redline.feedSeenAt"; // kept on this device, so a beat you've seen stays seen tomorrow
const savedSeenAt = (): number => {
  try {
    return Number(localStorage.getItem(SEEN_KEY)) || 0;
  } catch {
    return 0;
  }
};

export const useTabs = create<TabsState>()((set) => ({
  tab: "race",
  feedSeenAt: savedSeenAt(),
  setTab: (tab) => set({ tab }),
  markFeedSeen: () => {
    const now = Date.now();
    set({ feedSeenAt: now });
    try {
      localStorage.setItem(SEEN_KEY, String(now));
    } catch {}
  },
}));

// LIVE switched on: back to RACE. (subscribe runs outside React, on every change to useLiveMode,
// so it remembers the last value itself to spot the off → on moment.)
let wasLive = useLiveMode.getState().live;
useLiveMode.subscribe(() => {
  const { live } = useLiveMode.getState();
  if (live && !wasLive) useTabs.setState({ tab: "race" });
  wasLive = live;
});
