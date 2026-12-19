import { create } from "zustand";
import { POLL_MS, SEARCH_MS, garageCar, type Condition, type OpenStake, type Tier } from "@redline/shared";
import { cancelMatch, fetchGarage, findMatch, pollMatch, type MatchAnswer } from "../live/api";
import type { DialogStep } from "./useLiveMode";
import { useCarCheck } from "./useCarCheck";
import { useLiveRoom } from "./useLiveRoom";

// Open matchmaking on the phone: the RACE tab's PRIVATE MATCH | OPEN MATCH toggle and stake,
// then FIND RACE → the 15 s search (OpenSearch) → a room code → join it like any other room.

export type MatchMode = "private" | "open";
export type MatchError = "cant_afford" | "network";

// A search in progress: what you're queued for, your car as the lobby will show it, and when it runs out here.
export type Search = {
  readonly tier: Tier;
  readonly stake: OpenStake;
  readonly carId: string;
  readonly condition: Condition | null; // null until the garage answers
  readonly endsAt: number; // Date.now() time the 15 s run out (the bar and 0:12 count down to it)
};

type MatchmakingState = {
  readonly mode: MatchMode;
  readonly stake: OpenStake;
  readonly search: Search | null;
  readonly pending: { readonly carId: string; readonly stake: OpenStake } | null; // FIND RACE waiting on the car check
  readonly busy: boolean; // FIND RACE on its way: the button waits
  readonly error: MatchError | null;
  readonly setMode: (mode: MatchMode) => void;
  readonly setStake: (stake: OpenStake) => void;
  readonly find: (carId: string) => Promise<void>; // FIND RACE: the car check first if the car is worn
  readonly afterCheck: (openDialog: (step: DialogStep) => void) => void; // the car check's RACE AS IS / FIX: carry on
  readonly clearPending: () => void; // START GAME (private) took over
  readonly cancel: () => void;
};

// The poll timer lives outside the store: it's not something to render.
let timer: ReturnType<typeof setInterval> | undefined;
const stopPolling = (): void => {
  clearInterval(timer);
  timer = undefined;
};

export const useMatchmaking = create<MatchmakingState>()((set, get) => {
  // An answer from FIND RACE or a poll. matched → join the room (the lobby takes over the drawer).
  const handle = (answer: MatchAnswer): void => {
    if (!answer.ok) {
      stopPolling();
      return set({ search: null, busy: false, error: answer.error });
    }
    const { ticket } = answer;
    const search = get().search;
    if (ticket.status === "matched") {
      stopPolling();
      set({ search: null, busy: false });
      if (search) useLiveRoom.getState().join(ticket.code, search.carId);
      return;
    }
    if (ticket.status === "none") {
      stopPolling(); // cancelled somewhere else (another tab)
      set({ search: null, busy: false });
    }
  };

  // Ask the server, then every second until there's a room.
  const start = async (carId: string, stake: OpenStake): Promise<void> => {
    set({ busy: true, error: null });
    const answer = await findMatch({ carId, stake });
    if (!answer.ok) return handle(answer);
    const { ticket } = answer;
    const tier = ticket.status === "searching" ? ticket.tier : "sport";
    set({ search: { tier, stake, carId, condition: null, endsAt: Date.now() + SEARCH_MS }, busy: false });
    handle(answer);
    if (get().search) {
      stopPolling();
      timer = setInterval(() => void pollMatch().then((a) => get().search && handle(a)), POLL_MS);
      // Your car's condition for the queue card (IN QUEUE · 94% / 88%).
      const garage = await fetchGarage();
      const now = get().search;
      if (garage.ok && now) {
        const car = garageCar(garage.value, carId);
        set({ search: { ...now, condition: { engineHealth: car.engineHealth, tireHealth: car.tireHealth } } });
      }
    }
  };

  return {
    mode: "open", // the RACE tab opens on OPEN MATCH; PRIVATE MATCH gets a ring so it stays noticeable
    stake: 50,
    search: null,
    pending: null,
    busy: false,
    error: null,

    setMode: (mode) => set({ mode, error: null, pending: null }),
    setStake: (stake) => set({ stake, error: null }),

    find: async (carId) => {
      if (get().busy || get().search) return;
      const stake = get().stake;
      set({ error: null });
      // A worn car gets the car check first; its RACE AS IS / FIX comes back through afterCheck.
      if (await useCarCheck.getState().check(carId)) return set({ pending: { carId, stake } });
      await start(carId, stake);
    },

    afterCheck: (openDialog) => {
      const pending = get().pending;
      if (!pending) return openDialog("choose"); // it was START GAME: the private match dialog
      set({ pending: null });
      void start(pending.carId, pending.stake);
    },

    clearPending: () => set({ pending: null }),

    cancel: () => {
      stopPolling();
      set({ search: null, busy: false });
      void cancelMatch();
    },
  };
});
