import { useEffect } from "react";
import { create } from "zustand";
import { parseHubMessage, type ChallengeEnd, type ForYouItem, type HubMessage } from "@redline/shared";
import { HUB_PATH, connect, type Connection } from "../live/connection";
import { useAccount } from "./useAccount";

// Your PlayerHub, from the browser's side. While you're signed in (with a driver name) the app keeps one
// socket open to your hub: that's what makes you "● ONLINE" to everyone else, and FOR YOU arrives on it.
// The FEED tab (P5) reads forYou; a profile's challenge timer reads ended.

type PresenceState = {
  readonly connected: boolean;
  readonly forYou: readonly ForYouItem[]; // newest first; the FEED tab's badge counts these
  readonly ended: { readonly toId: string; readonly reason: ChallengeEnd } | null; // the last challenge you sent that ran out
};

const EMPTY: PresenceState = { connected: false, forYou: [], ended: null };
const RETRY_MS = 10_000; // the socket gave up (server restart, long sleep): try again this often

export const usePresence = create<PresenceState>()(() => EMPTY);

const handle = (msg: HubMessage): void => {
  switch (msg.type) {
    case "forYou":
      usePresence.setState({ forYou: msg.items });
      return;
    case "challengeEnded":
      usePresence.setState({ ended: { toId: msg.toId, reason: msg.reason } });
      return;
    default: {
      const unhandled: never = msg; // a new hub message won't compile until it's handled here
      return unhandled;
    }
  }
};

// Called once, from App: opens the hub socket when you're signed in, closes it when you're not.
export const usePresenceSocket = (): void => {
  // Your id once you're signed in with a name; null otherwise (a new account picks its name first).
  const userId = useAccount((s) => (s.status === "signedIn" && s.me?.name ? s.me.id : null));

  // Ask the server who's signed in when the app opens, so you're online without tapping LIVE.
  useEffect(() => {
    if (useAccount.getState().status === "unknown") void useAccount.getState().load();
  }, []);

  useEffect(() => {
    if (!userId) return;
    let conn: Connection<never> | null = null; // never: the browser sends nothing on this socket
    let retry: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const open = (): void => {
      conn = connect<never, HubMessage>(
        HUB_PATH,
        {
          onOpen: () => usePresence.setState({ connected: true }),
          onMessage: handle,
          onDrop: () => usePresence.setState({ connected: false }),
          onEnd: () => {
            usePresence.setState({ connected: false });
            if (!stopped) retry = setTimeout(open, RETRY_MS);
          },
        },
        parseHubMessage,
      );
    };

    open();
    // Signed out (or a different account): close it and forget what it held.
    return () => {
      stopped = true;
      clearTimeout(retry);
      conn?.close();
      usePresence.setState(EMPTY);
    };
  }, [userId]);
};
