import { useEffect } from "react";
import { selectSignInStep, useAccount } from "./useAccount";
import { useLiveMode } from "./useLiveMode";
import { useLiveRoom } from "./useLiveRoom";

// Opening redline.../j/48217 switches LIVE on and opens the join step with the code filled in.
// Signed out, it waits: sign in first, then the join step opens (SignInFlow finishes it).
// Then the address bar goes back to "/", so a refresh doesn't do it again.
export const useJoinLink = (): void => {
  useEffect(() => {
    const match = /^\/j\/(\d{5})\/?$/.exec(location.pathname);
    const code = match?.[1];
    if (!code) return;
    history.replaceState(null, "", "/");
    useLiveMode.getState().setLive(true);
    void (async () => {
      await useLiveRoom.getState().loadWallet(); // also finds out who's signed in
      if (selectSignInStep(useAccount.getState()) === null) useLiveMode.getState().openDialog("join", code);
      else useAccount.getState().setPendingJoin(code);
    })();
  }, []);
};