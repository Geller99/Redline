import { useEffect } from "react";
import { rememberedLive, useLiveMode } from "./useLiveMode";
import { useLiveRoom } from "./useLiveRoom";

// A refresh used to look like a sign-out: the session cookie was still there, but the app started with LIVE
// off and only asks who's signed in when LIVE goes on. Now, if LIVE was on last time, it comes back on and
// loads your wallet (which also finds out who's signed in). Links (/j, /p, /bmr) do their own thing first.
export const useLiveResume = (): void => {
  useEffect(() => {
    if (/^\/(j|p|bmr)\//.test(location.pathname)) return;
    if (!rememberedLive() || useLiveMode.getState().live) return;
    useLiveMode.getState().setLive(true);
    void useLiveRoom.getState().loadWallet();
  }, []);
};
