import { create } from "zustand";
import { parseDriverName, parseEmail, parseLoginCode, type Me } from "@redline/shared";
import { claimName, deleteAccount, fetchMe, requestCode, signOut, verifyCode, type ApiFailure } from "../live/api";

// Who's signed in, and where they are in signing in: email → code → driver name (new accounts only).
// Offline racing never needs this; LIVE does.

export type AccountStatus = "unknown" | "signedOut" | "signedIn"; // unknown: not asked the server yet
export type SignInStep = "email" | "code" | "name";
export type SignInError = Pick<ApiFailure, "error" | "waitS">;

type AccountState = {
  readonly status: AccountStatus;
  readonly me: Me | null;
  readonly email: string; // where the code went
  readonly codeSentAt: number | null; // null: no code sent yet (the email step)
  readonly busy: boolean; // a request is out: buttons wait
  readonly error: SignInError | null;
  readonly pendingJoin: string | null; // a /j/CODE link opened while signed out: join once signed in
  readonly pendingBonus: PendingBonus | null; // a guest tapped SIGN UP after a Beat My Run race: the bonus waits for the name step
  readonly load: () => Promise<Me | null>;
  readonly sendCode: (email: string) => Promise<void>;
  readonly verify: (code: string) => Promise<Me | null>;
  readonly pickName: (name: string) => Promise<Me | null>;
  readonly editEmail: () => void;
  readonly clearError: () => void;
  readonly setPendingJoin: (code: string | null) => void;
  readonly setPendingBonus: (bonus: PendingBonus | null) => void;
  readonly signOut: () => Promise<void>; // SIGN OUT: this browser only
  readonly deleteAccount: (typedName: string) => Promise<boolean>; // DELETE FOREVER: true when it's gone
};

// SIGN UP · +250 CR BONUS: the run that earns it (null if it never reached the server) and the name to keep.
export type PendingBonus = { readonly runId: string | null; readonly name: string };

export const useAccount = create<AccountState>()((set, get) => ({
  status: "unknown",
  me: null,
  email: "",
  codeSentAt: null,
  busy: false,
  error: null,
  pendingJoin: null,
  pendingBonus: null,

  // Ask the server who we are. A network failure on the very first ask shows the sign-in screen
  // (its buttons will say what's wrong); after that, a blip keeps what we already knew.
  load: async () => {
    const res = await fetchMe();
    if (res.ok) {
      set({ status: "signedIn", me: res.value });
      return res.value;
    }
    if (res.error === "signedOut" || get().status === "unknown") set({ status: "signedOut", me: null });
    return null;
  },

  // Email step → code step. Checked here first, so a typo never costs a request.
  sendCode: async (raw) => {
    const email = parseEmail(raw);
    if (!email) return set({ error: { error: "badEmail" } });
    set({ busy: true, error: null });
    const res = await requestCode(email);
    if (res.ok) set({ busy: false, email, codeSentAt: Date.now() });
    else set({ busy: false, error: res });
  },

  // Code step → signed in. Returns Me so the screen knows whether a name comes next.
  verify: async (raw) => {
    const code = parseLoginCode(raw);
    if (!code) {
      set({ error: { error: "badCode" } });
      return null;
    }
    set({ busy: true, error: null });
    const res = await verifyCode(get().email, code);
    if (!res.ok) {
      set({ busy: false, error: res });
      return null;
    }
    set({ busy: false, status: "signedIn", me: res.value, codeSentAt: null });
    return res.value;
  },

  // Name step → done.
  pickName: async (raw) => {
    const name = parseDriverName(raw);
    if (!name) {
      set({ error: { error: "badName" } });
      return null;
    }
    set({ busy: true, error: null });
    const res = await claimName(name, get().pendingBonus?.runId ?? null); // the bonus, if a best run is waiting
    if (!res.ok) {
      set({ busy: false, error: res });
      return null;
    }
    set({ busy: false, me: res.value });
    return res.value;
  },

  // WRONG EMAIL? / BACK from the code step
  editEmail: () => set({ codeSentAt: null, error: null }),

  // Typing again: the old complaint goes away.
  clearError: () => {
    if (get().error) set({ error: null });
  },

  setPendingJoin: (code) => set({ pendingJoin: code }),
  setPendingBonus: (bonus) => set({ pendingBonus: bonus }),

  // SIGN OUT: no confirm. The cookie goes; signed-out state is the same as never signed in.
  signOut: async () => {
    await signOut();
    set({ status: "signedOut", me: null, email: "", codeSentAt: null, error: null });
  },

  // DELETE FOREVER. On success the account is gone and this browser is signed out.
  deleteAccount: async (typedName) => {
    set({ busy: true });
    const res = await deleteAccount(typedName);
    set({ busy: false });
    if (!res.ok) return false;
    set({ status: "signedOut", me: null, email: "", codeSentAt: null, error: null });
    return true;
  },
}));

// Which sign-in screen to show, or null when none is needed (signed in with a name, or still asking).
export const selectSignInStep = (s: AccountState): SignInStep | null => {
  if (s.status === "signedIn") return s.me?.name ? null : "name";
  if (s.status === "signedOut") return s.codeSentAt === null ? "email" : "code";
  return null;
};