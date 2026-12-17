import { useEffect } from "react";
import { useLiveMode } from "./useLiveMode";
import { useLiveRoom } from "./useLiveRoom";

// Opening redline.../j/48217 switches LIVE on and opens the join step with the code filled in.
// Then the address bar goes back to "/", so a refresh doesn't do it again.
export const useJoinLink = (): void => {
  useEffect(() => {
    const match = /^\/j\/(\d{5})\/?$/.exec(location.pathname);
    if (!match?.[1]) return;
    history.replaceState(null, "", "/");
    useLiveMode.getState().setLive(true);
    void useLiveRoom.getState().loadWallet();
    useLiveMode.getState().openDialog("join", match[1]);
  }, []);
};