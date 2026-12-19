import { useEffect } from "react";
import { selectSignInStep, useAccount } from "./useAccount";
import { useLiveMode } from "./useLiveMode";
import { useLiveRoom } from "./useLiveRoom";
import { useProfile } from "./useProfile";

// Opening redlineruns.com/p/havoc switches LIVE on and opens Havoc's profile (profiles are for signed-in drivers).
// Signed out, you land on the sign-in step; the link's preview card is what it was for. The address bar goes
// back to "/", so a refresh doesn't do it again.
export const useProfileLink = (): void => {
  useEffect(() => {
    const match = /^\/p\/([A-Za-z0-9_]{3,8})\/?$/.exec(location.pathname);
    const name = match?.[1];
    if (!name) return;
    history.replaceState(null, "", "/");
    useLiveMode.getState().setLive(true);
    void (async () => {
      await useLiveRoom.getState().loadWallet(); // also finds out who's signed in
      if (selectSignInStep(useAccount.getState()) !== null) return;
      const res = await fetch(`/api/og/driver/${encodeURIComponent(name)}`).catch(() => null);
      const body: unknown = res?.ok ? await res.json().catch(() => null) : null;
      const id = typeof body === "object" && body !== null ? (body as Record<string, unknown>).id : null;
      if (typeof id === "string") void useProfile.getState().open(id, "race");
    })();
  }, []);
};
