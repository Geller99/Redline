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
  readonly setTab: (tab: TabId) => void;
};

export const useTabs = create<TabsState>()((set) => ({
  tab: "race",
  setTab: (tab) => set({ tab }),
}));

// LIVE switched on: back to RACE. (subscribe runs outside React, on every change to useLiveMode,
// so it remembers the last value itself to spot the off → on moment.)
let wasLive = useLiveMode.getState().live;
useLiveMode.subscribe(() => {
  const { live } = useLiveMode.getState();
  if (live && !wasLive) useTabs.setState({ tab: "race" });
  wasLive = live;
});
