import { useSyncExternalStore } from "react";

// Must match the @media (max-width: 760px) breakpoint in the CSS.
const PHONE_QUERY = "(max-width: 760px)";

// React calls this once to start listening, and the returned function to stop.
const subscribe = (onChange: () => void): (() => void) => {
  const media = window.matchMedia(PHONE_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};

const isPhone = (): boolean => window.matchMedia(PHONE_QUERY).matches;

// True on a phone-sized screen. Re-renders when the window crosses the breakpoint (rotate, resize).
export const usePhoneLayout = (): boolean => useSyncExternalStore(subscribe, isPhone, () => false);