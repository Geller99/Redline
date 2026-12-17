import type { RaceInput } from "@redline/shared";

// The opponent's side of a live race, as it arrives: their taps waiting to go into the sim,
// and when we last heard anything from them. The socket fills it; the race loop drains it every frame.
// Plain module state, not a store: nothing here is rendered by React.

let pending: RaceInput[] = [];
let heardAt = 0; // Date.now() of their last tap or heartbeat

export const pushOppTap = (input: RaceInput): void => {
  pending.push(input);
  heardAt = Date.now();
};

export const markHeard = (): void => {
  heardAt = Date.now();
};

// Everything that arrived since the last call, oldest first.
export const drainOppTaps = (): RaceInput[] => {
  const taps = pending;
  pending = [];
  return taps;
};

export const lastHeardAt = (): number => heardAt;

// A new race: forget the last one's leftovers, and count from now.
export const resetRemote = (): void => {
  pending = [];
  heardAt = Date.now();
};

// What the race canvas needs from a remote opponent.
export type Remote = {
  readonly drain: () => RaceInput[];
  readonly lastHeardAt: () => number;
};

export const remoteFeed: Remote = { drain: drainOppTaps, lastHeardAt };