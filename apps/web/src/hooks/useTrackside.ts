import { create } from "zustand";
import { dailyMatchup, dayKey } from "@redline/shared";
import { pushFeed, type FeedEntry, type FeedItem } from "../game/feed";
import { openingFeed } from "../game/feedText";

// The trackside feed: the lines to show, and a way to add one.
type Trackside = {
  readonly items: readonly FeedItem[];
  readonly post: (entry: FeedEntry) => void;
};

// The two opening lines get ids 0 and 1; posts carry on from there.
const opening: readonly FeedItem[] = openingFeed(dailyMatchup(dayKey(new Date()))).map((entry, id) => ({ ...entry, id }));
let nextId = opening.length; // a plain variable is enough: the store is created once, when this file loads

// A Zustand store. create() returns a hook, so components read it like any other hook,
// and plain code (the v2 socket handler) can reach it too: useTrackside.getState().post(...).
// The <Trackside>() with empty parens is how Zustand wants the type passed in TypeScript.
export const useTrackside = create<Trackside>()((set) => ({
  items: opening,
  // set() merges what you return into the store and re-renders only the readers whose slice changed.
  post: (entry) => set((state) => ({ items: pushFeed(state.items, { ...entry, id: nextId++ }) })),
}));