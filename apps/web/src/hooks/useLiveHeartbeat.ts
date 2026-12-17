import { useEffect } from "react";
import { COUNTDOWN_SECONDS } from "@redline/shared";
import { serverNow } from "../live/clock";
import { useLiveRoom } from "./useLiveRoom";

const BEAT_MS = 100; // 10 a second

// While a live race runs, tell the server (and through it the opponent) "still here, at race time t".
// The opponent greys your car out after 0.5 s of silence; the server's referee checks the race on each beat.
export const useLiveHeartbeat = (): void => {
  const racing = useLiveRoom((s) => s.room?.phase === "racing");
  const start = useLiveRoom((s) => s.start);

  useEffect(() => {
    if (!racing || !start) return;
    const id = setInterval(() => {
      const { clock, send } = useLiveRoom.getState();
      const t = (serverNow(clock) - start.startAt) / 1000 - COUNTDOWN_SECONDS;
      send({ type: "beat", t });
    }, BEAT_MS);
    return () => clearInterval(id);
  }, [racing, start]);
};