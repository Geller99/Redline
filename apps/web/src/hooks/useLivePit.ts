import { create } from "zustand";

// Whether the room card shows the pit lane instead of the result. The drawer (phone) and the left panel
// (desktop) swap their contents in place: no dialog. Closed when a race starts and when you leave the room.
type LivePit = {
  readonly open: boolean;
  readonly show: () => void;
  readonly hide: () => void;
};

export const useLivePit = create<LivePit>()((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));