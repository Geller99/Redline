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

export const useLiveMode = create<LiveMode>()((set) => ({
  live: false,
  dialog: null,
  joinCode: "",
  confirmingLeave: false,
  setLive: (live) => set({ live, dialog: null }),
  openDialog: (step, joinCode) => set((s) => ({ dialog: step, joinCode: joinCode ?? s.joinCode })),
  closeDialog: () => set({ dialog: null }),
  askLeave: () => set({ confirmingLeave: true }),
  cancelLeave: () => set({ confirmingLeave: false }),
}));