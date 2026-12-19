import { create } from "zustand";
import { replaySetup, type RaceReplay, type RaceSetup } from "@redline/shared";
import { fetchReplay, setFollow } from "../live/api";
import { useClip } from "./useClip";

// Feed replays (FeedEvent): tap a race on ON THE STRIP, or ▶ REPLAY on a try at your best link, and the race
// plays again on the track, re-simulated on this phone from its saved taps. Your own car steps aside.
// It plays as soon as it loads, and is filmed with the race video recorder, so SAVE VIDEO is ready at the end.

export type ReplayKind = "races" | "best";

type ReplayState = {
  readonly status: "loading" | "ready" | "failed" | null; // null: no replay open
  readonly replay: RaceReplay | null;
  readonly setup: RaceSetup | null; // a new one per WATCH, so the canvas starts over
  readonly open: (kind: ReplayKind, id: string) => Promise<void>;
  readonly watch: () => void;
  readonly close: () => void;
  readonly toggleFollow: (seat: 0 | 1) => Promise<void>;
};

let opening = ""; // the replay being loaded, so a slow answer for an older tap is ignored

export const useReplay = create<ReplayState>()((set, get) => ({
  status: null,
  replay: null,
  setup: null,

  open: async (kind, id) => {
    opening = `${kind}/${id}`;
    useClip.getState().discard(); // the last race's video isn't this one's
    set({ status: "loading", replay: null, setup: null });
    const res = await fetchReplay(kind, id);
    if (opening !== `${kind}/${id}` || get().status !== "loading") return;
    if (!res.ok) return set({ status: "failed" });
    set({ status: "ready", replay: res.value });
    get().watch();
  },

  // ▶ WATCH: from the line again.
  watch: () => {
    const { replay } = get();
    if (replay) set({ setup: replaySetup(replay) });
  },

  close: () => {
    opening = "";
    set({ status: null, replay: null, setup: null });
  },

  // + FOLLOW / FOLLOWING ✓ on either driver. Shown at once, put back if the server says no.
  toggleFollow: async (seat) => {
    const { replay } = get();
    const d = replay?.drivers[seat];
    if (!replay || !d?.driver.id || d.following === null) return;
    const flip = (following: boolean) => {
      const now = get().replay;
      if (!now || now.id !== replay.id) return;
      const [a, b] = now.drivers;
      const drivers: RaceReplay["drivers"] = seat === 0 ? [{ ...a, following }, b] : [a, { ...b, following }];
      set({ replay: { ...now, drivers } });
    };
    flip(!d.following);
    if (!(await setFollow(d.driver.id, !d.following)).ok) flip(d.following);
  },
}));
