import { useEffect, useRef, useState } from "react";

// How much a value just fell, for a "−0.8%" pop. Drops that come in quick succession add up
// into one pop; it disappears SHOW_MS after the last one.
export type Drop = {
  readonly amount: number;
  readonly key: number; // changes for each new pop, so React remounts it and the animation replays
};

const MIN_DROP = 0.05; // ignore rounding noise
const SHOW_MS = 900;

// enabled = false: track the value silently (e.g. switching cars in the pit shouldn't pop).
export const useDrop = (value: number, enabled: boolean): Drop | null => {
  const [drop, setDrop] = useState<Drop | null>(null);
  const previous = useRef(value);
  const pops = useRef(0); // counts pops so each one gets a fresh key

  // Compare with the last value we saw.
  useEffect(() => {
    const fell = previous.current - value;
    previous.current = value;
    if (!enabled || fell < MIN_DROP) return;
    pops.current += 1;
    const key = pops.current;
    // A pop already showing just grows; otherwise start a new one.
    setDrop((d) => (d ? { ...d, amount: d.amount + fell } : { amount: fell, key }));
  }, [value, enabled]);

  // Hide the pop a moment after the last drop. Each new drop restarts the timer.
  useEffect(() => {
    if (!drop) return;
    const timer = setTimeout(() => setDrop(null), SHOW_MS);
    return () => clearTimeout(timer);
  }, [drop]);

  return drop;
};