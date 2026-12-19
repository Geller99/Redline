import { create } from "zustand";

// PRIVACY & TERMS and what follows DELETE ACCOUNT. The terms swap the drawer (desktop: the left panel)
// like a profile does: from PROFILE (with the delete box at the bottom) or from the sign-in step (without it).
// After a delete, "deleted" holds the ACCOUNT DELETED screen until BACK TO THE GAME.

export type PrivacyView = "profile" | "signin" | "deleted";

type PrivacyState = {
  readonly view: PrivacyView | null; // null: not showing
  readonly open: (from: "profile" | "signin") => void;
  readonly deleted: () => void;
  readonly close: () => void;
};

export const usePrivacy = create<PrivacyState>()((set) => ({
  view: null,
  open: (from) => set({ view: from }),
  deleted: () => set({ view: "deleted" }),
  close: () => set({ view: null }),
}));
