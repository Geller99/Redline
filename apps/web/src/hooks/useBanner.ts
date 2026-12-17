import { create } from "zustand";
import type { FeedEntry } from "../game/feed";

// The banner over the track: one short notice at a time ("Jay left the room"), gone after a few seconds.
// The same line also goes into the trackside feed, so nothing is lost if you blink.

const SHOW_MS = 4_000;

export type Banner = FeedEntry & { readonly id: number }; // id: a new banner replays its animation

type BannerState = {
  readonly banner: Banner | null;
  readonly show: (entry: FeedEntry) => void;
};

let nextId = 0;

export const useBanner = create<BannerState>()((set, get) => ({
  banner: null,
  show: (entry) => {
    const id = nextId++;
    set({ banner: { ...entry, id } });
    // Hide it later, unless a newer banner has replaced it by then.
    setTimeout(() => {
      if (get().banner?.id === id) set({ banner: null });
    }, SHOW_MS);
  },
}));