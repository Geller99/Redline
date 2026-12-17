import { useMemo } from "react";
import { liveSetup, type RaceSetup } from "@redline/shared";
import { serverNow } from "../live/clock";
import { useLiveRoom } from "./useLiveRoom";

// What the race canvas needs for a live race: the setup built from the server's start message,
// which car is yours, and when the countdown begins on this device's clock.
export type LiveStage = {
  readonly setup: RaceSetup;
  readonly playerIndex: number;
  readonly startAtMs: number; // performance.now() time the countdown begins
  readonly tag: string; // "LIVE · vs Jay"
};

// Null when there's no live race to show (no start yet, or the room went back to the lobby).
export const useLiveStage = (): LiveStage | null => {
  const start = useLiveRoom((s) => s.start);
  const room = useLiveRoom((s) => s.room);
  const showing = room !== null && (room.phase === "racing" || room.phase === "result");
  const you = room?.you ?? 0;
  const rival = room?.players.find((_, i) => i !== you)?.name ?? "rival";

  // Built once per start message, and ONLY then: a new setup object restarts the race loop and wipes
  // every tap. (The bug: this used to also depend on room.settings, and every room update is a new
  // object, so a mid-race update, like the rival dropping, restarted your race from zero.)
  const built = useMemo(() => {
    const { clock, room: now } = useLiveRoom.getState();
    const settings = now?.settings;
    if (!start || !settings) return null;
    // The server's start time, moved onto this device's clock (offset from the ping/pongs).
    const startAtMs = performance.now() + (start.startAt - serverNow(clock));
    return { setup: liveSetup(start.seed, settings, start.racers, []), startAtMs };
  }, [start]);

  if (!showing || !built) return null;
  return { ...built, playerIndex: you, tag: `LIVE · vs ${rival}` };
};