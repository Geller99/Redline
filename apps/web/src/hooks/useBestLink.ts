import { useEffect } from "react";
import { BEST_LINK_PATTERN } from "@redline/shared";
import { DEFAULT_CONFIG } from "../game/races";
import { useBest } from "./useBest";

// Opening redlineruns.com/bmr/havoc puts Havoc's best on the line: the entry screen with his run as the ghost.
// No account needed, and LIVE stays as it was. Then the address bar goes back to "/", so a refresh doesn't do it again.
export const useBestLink = (): void => {
  useEffect(() => {
    const name = BEST_LINK_PATTERN.exec(location.pathname)?.[1];
    if (!name) return;
    history.replaceState(null, "", "/");
    void useBest.getState().open(name, DEFAULT_CONFIG.carId);
  }, []);
};
