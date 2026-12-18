import { create } from "zustand";
import { CHALLENGE_MS, type CreateRoomRequest, type Profile } from "@redline/shared";
import { cancelChallenge, fetchProfile, sendChallenge, setFollow } from "../live/api";
import { useLiveMode } from "./useLiveMode";
import { usePresence } from "./usePresence";
import { useLiveRoom } from "./useLiveRoom";
import { useTabs, type TabId } from "./useTabs";

// Profiles from the browser's side: your own (the card on top, TOP RIVALS), the driver you've opened
// (from RANKINGS, FEED or your rivals), and the challenge you've sent them.
//
// A challenge is a private room on your RACE-tab terms: CHALLENGE opens it, waits until you're in it alone,
// then sends it. While it waits, the drawer shows their profile with the 0:52 timer instead of the room card.
// CANCEL or the timer running out closes the room. When they join, the room's lobby takes over.

type Viewing = {
  readonly id: string;
  readonly back: TabId; // where ← goes: the tab you came from
};

type Sent = {
  readonly toId: string;
  readonly expiresAt: number; // this browser's clock
};

export type ChallengeError = "offline" | "failed";

type ProfileState = {
  readonly me: Profile | null; // your own, with TOP RIVALS
  readonly viewing: Viewing | null; // someone else's profile is open
  readonly them: Profile | null; // that profile, once loaded
  readonly sent: Sent | null; // your challenge to them is waiting
  readonly busy: boolean;
  readonly error: ChallengeError | null;
  readonly loadMe: () => Promise<void>;
  readonly open: (id: string, back: TabId) => Promise<void>;
  readonly close: () => void;
  readonly toggleFollow: () => Promise<void>;
  readonly challenge: (request: CreateRoomRequest) => Promise<void>;
  readonly cancel: () => Promise<void>;
  readonly expire: () => void;
};

const ROOM_WAIT_MS = 8_000; // how long CHALLENGE waits for its room to open before giving up

// Resolves with the room's code once you're in it alone, or null if it never opens.
const roomReady = (): Promise<string | null> =>
  new Promise((resolve) => {
    let stop = (): void => {};
    const done = (code: string | null): void => {
      stop();
      clearTimeout(timer);
      resolve(code);
    };
    const check = (): void => {
      const s = useLiveRoom.getState();
      if (s.room?.phase === "waiting") done(s.room.code);
      else if (s.status === "ended" || s.status === "idle") done(null);
    };
    const timer = setTimeout(() => done(null), ROOM_WAIT_MS);
    stop = useLiveRoom.subscribe(check);
    check();
  });

export const useProfile = create<ProfileState>()((set, get) => {
  // The challenge is over without a race: close its room (if it's still yours alone) and forget it.
  const dropChallenge = (): void => {
    if (useLiveRoom.getState().room?.phase === "waiting") useLiveRoom.getState().leave();
    set({ sent: null });
  };

  return {
    me: null,
    viewing: null,
    them: null,
    sent: null,
    busy: false,
    error: null,

    loadMe: async () => {
      const res = await fetchProfile("me");
      if (res.ok) set({ me: res.value });
    },

    // Opening yourself (your row in RANKINGS) goes to your PROFILE tab instead.
    open: async (id, back) => {
      if (id === get().me?.id) {
        set({ viewing: null, them: null });
        useTabs.getState().setTab("profile");
        return;
      }
      set({ viewing: { id, back }, them: null, error: null });
      const res = await fetchProfile(id);
      if (res.ok && get().viewing?.id === id) set({ them: res.value }); // still the one open
    },

    // ← RANKINGS (or wherever you came from). A challenge still waiting is cancelled first.
    close: () => {
      if (get().sent) void get().cancel();
      const back = get().viewing?.back;
      set({ viewing: null, them: null, error: null });
      if (back) useTabs.getState().setTab(back);
    },

    // + FOLLOW / FOLLOWING ✓: flips at once, and flips back if the server says no.
    toggleFollow: async () => {
      const them = get().them;
      if (!them) return;
      const on = !them.following;
      const flip = (p: Profile, following: boolean): Profile => ({ ...p, following, followers: p.followers + (following ? 1 : -1) });
      set({ them: flip(them, on) });
      const res = await setFollow(them.id, on);
      const now = get().them;
      if (!res.ok && now?.id === them.id) set({ them: flip(now, !on) });
    },

    challenge: async (request) => {
      const them = get().them;
      if (!them || get().busy) return;
      set({ busy: true, error: null });
      await useLiveRoom.getState().create(request);
      const code = await roomReady();
      if (!code) return set({ busy: false, error: "failed" });
      const res = await sendChallenge(them.id, code);
      if (!res.ok) {
        useLiveRoom.getState().leave(); // nobody's coming: close the room
        return set({ busy: false, error: res.error });
      }
      set({ busy: false, sent: { toId: them.id, expiresAt: Date.now() + CHALLENGE_MS } });
    },

    cancel: async () => {
      const sent = get().sent;
      if (!sent) return;
      dropChallenge();
      await cancelChallenge(sent.toId);
    },

    // The 0:00 timer, or the hub saying it ran out.
    expire: () => {
      if (get().sent) dropChallenge();
    },
  };
});

// ── Keeping up with the rest of the app (these run outside React, on every change) ──

// The hub says the challenge you sent ran out.
usePresence.subscribe(() => {
  const ended = usePresence.getState().ended;
  const sent = useProfile.getState().sent;
  if (ended && sent && ended.toId === sent.toId) useProfile.getState().expire();
});

// They joined (the room left "waiting"), or the room closed: the challenge has done its job.
// Joining puts you in the lobby, which has no tabs, so the profile closes too.
useLiveRoom.subscribe(() => {
  const { sent } = useProfile.getState();
  if (!sent) return;
  const s = useLiveRoom.getState();
  if (s.room && s.room.phase !== "waiting") useProfile.setState({ sent: null, viewing: null, them: null });
  else if (!s.room && s.status !== "connecting") useProfile.setState({ sent: null });
});

// LIVE switched off: nothing stays open.
useLiveMode.subscribe(() => {
  if (!useLiveMode.getState().live && useProfile.getState().viewing) useProfile.setState({ viewing: null, them: null, sent: null, error: null });
});
