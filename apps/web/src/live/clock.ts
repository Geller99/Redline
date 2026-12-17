// Clock sync. The server says "the race starts at 1797481902104" in ITS clock, and phone clocks
// are often off by a second or more. So we measure the gap with a few ping/pong round trips.

export type ClockSample = {
  readonly offsetMs: number; // add to Date.now() to get server time
  readonly rttMs: number; // round trip: there and back
};

// One round trip. The server stamped its time somewhere in the middle; we assume exactly halfway.
export const sampleFrom = (sentAt: number, serverNow: number, receivedAt: number): ClockSample => {
  const rttMs = receivedAt - sentAt;
  return { rttMs, offsetMs: serverNow - (sentAt + rttMs / 2) };
};

// Keep the fastest round trip: the less time a ping spent in flight, the less "halfway" can be wrong.
export const bestSample = (current: ClockSample | null, next: ClockSample): ClockSample =>
  current === null || next.rttMs < current.rttMs ? next : current;

// Server time right now, by this device's clock.
export const serverNow = (clock: ClockSample | null): number => Date.now() + (clock?.offsetMs ?? 0);