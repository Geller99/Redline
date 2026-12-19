import { create } from "zustand";

// Live mode on the client: is LIVE switched on, which step of the Private Match dialog is open,
// and whether the "leave the room?" warning is showing. (The room itself lives in useLiveRoom.)

export type DialogStep = "choose" | "join" | "room";

type LiveMode = {
  readonly live: boolean;
  readonly dialog: DialogStep | null; // null: closed
  readonly joinCode: string; // prefilled from a /j/CODE link
  readonly confirmingLeave: boolean;
  readonly setLive: (live: boolean) => void;
  readonly openDialog: (step: DialogStep, joinCode?: string) => void;
  readonly closeDialog: () => void;
  readonly askLeave: () => void;
  readonly cancelLeave: () => void;
};

// LIVE stays on across a refresh: the choice is remembered on this device. Storage can be missing or
// blocked (private mode), so every read and write is wrapped; then it simply starts off, as before.
const LIVE_KEY = "redline.live";
export const rememberedLive = (): boolean => {
  try {
    return localStorage.getItem(LIVE_KEY) === "1";
  } catch {
    return false;
  }
};
const rememberLive = (live: boolean): void => {
  try {
    localStorage.setItem(LIVE_KEY, live ? "1" : "0");
  } catch {
    // nothing to do: it just won't be remembered
  }
};

export const useLiveMode = create<LiveMode>()((set) => ({
  live: false, // useLiveResume switches it on at start when it was on last time
  dialog: null,
  joinCode: "",
  confirmingLeave: false,
  setLive: (live) => {
    rememberLive(live);
    set({ live, dialog: null });
  },
  openDialog: (step, joinCode) => set((s) => ({ dialog: step, joinCode: joinCode ?? s.joinCode })),
  closeDialog: () => set({ dialog: null }),
  askLeave: () => set({ confirmingLeave: true }),
  cancelLeave: () => set({ confirmingLeave: false }),
}));