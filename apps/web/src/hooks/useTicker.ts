import { useEffect, useState } from "react";

// Re-renders every `ms` while `active`, and returns the time. For countdowns.
export const useTicker = (active: boolean, ms = 200): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [active, ms]);
  return now;
};