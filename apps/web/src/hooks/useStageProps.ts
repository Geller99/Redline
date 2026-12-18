import type { RaceInput } from "@redline/shared";
import type { Verdict } from "../game/effects";
import { mmss, verdictFor } from "../game/liveText";
import { serverNow } from "../live/clock";
import { remoteFeed, type Remote } from "../live/remote";
import type { RaceSummary } from "../game/summary";
import { useLiveHeartbeat } from "./useLiveHeartbeat";
import { useLiveMode } from "./useLiveMode";
import { useLiveRoom } from "./useLiveRoom";
import { useLiveStage } from "./useLiveStage";
import { usePhoneLayout } from "./usePhoneLayout";
import { useTicker } from "./useTicker";
import type { RaceSession } from "./useRaceSession";

const noop = () => {};

// Everything the race canvas gets, offline or live. Keeps the choice out of App (App is layout only).
// Live: the race comes from the server's start, your taps go to the server, the opponent's come back,
// and the offline session (bank, series, garage) stays out of it.
export type StageProps = {
  readonly racing: boolean;
  readonly canvas: {
    readonly setup: RaceSession["setup"];
    readonly playerIndex: number;
    readonly started: boolean;
    readonly lineCue: string;
    readonly tag: string;
    readonly liveGarage: boolean;
    readonly onStartRequest: () => void;
    readonly onFinish: (summary: RaceSummary) => void;
    readonly onResetRequest: () => void;
    readonly abortSignal: number;
    readonly onAbort: (summary: RaceSummary) => void;
    readonly startAtMs: number | null;
    readonly remote: Remote | null;
    readonly onInput?: (input: RaceInput) => void;
    readonly verdict?: Verdict | null;
    readonly record?: boolean;
  };
};

// The cue at the top of the track with LIVE on and no race running, like the prototype.
const liveCue = (phase: string | undefined, secondsLeft: number, phone: boolean): string => {
  if (phase === "lobby") return `RACE STARTS IN ${Math.ceil(secondsLeft)}${phone ? "" : " · OR AS SOON AS YOU'RE BOTH READY"}`;
  if (phase === "waiting") return "WAITING FOR A DRIVER";
  return "PICK A MODE · PRACTICE IS OFFLINE ONLY";
};

export const useStageProps = (session: RaceSession): StageProps => {
  const live = useLiveMode((s) => s.live);
  const stage = useLiveStage();
  const send = useLiveRoom((s) => s.send);
  const liveRacing = useLiveRoom((s) => s.room?.phase === "racing");
  const room = useLiveRoom((s) => s.room);
  const clock = useLiveRoom((s) => s.clock);
  const result = useLiveRoom((s) => s.result);
  const seat = useLiveRoom((s) => s.resultSeat);
  const rival = useLiveRoom((s) => s.rivalName);
  const phone = usePhoneLayout();
  useLiveHeartbeat(); // 10 beats a second while a live race runs
  useTicker(room?.phase === "lobby" || room?.phase === "result"); // the cue counts down with the lobby or closing timer
  const secondsLeft = room?.startsAt == null ? 10 : Math.max(0, (room.startsAt - serverNow(clock)) / 1000);
  const closesIn = room?.expiresAt == null ? null : room.expiresAt - serverNow(clock);

  if (stage) {
    return {
      racing: liveRacing,
      canvas: {
        setup: stage.setup,
        playerIndex: stage.playerIndex,
        started: true,
        // After the result, the cue counts the room down for both drivers.
        lineCue: !result ? "WAITING FOR THE RESULT" : closesIn === null ? "RACE OVER" : `RACE OVER · ROOM CLOSES IN ${mmss(closesIn)}`,
        tag: stage.tag,
        liveGarage: true, // the garage panel shows your live car (RightPanel swaps it in) ticking down as you drive
        onStartRequest: noop,
        // The server's referee decides the result; this phone keeps its own run for accuracy and RACE REPORT.
        onFinish: (summary) => useLiveRoom.getState().setOwnReport(summary.report),
        onResetRequest: noop, // ↻ / R can't abandon a live race: the LIVE pill does that
        abortSignal: 0,
        onAbort: noop,
        startAtMs: stage.startAtMs,
        remote: remoteFeed,
        onInput: (input) => send({ type: "tap", input }),
        verdict: result ? verdictFor(result, seat, rival) : null, // the referee's word, not this phone's sim
        record: true, // film it for SHARE VIDEO
      },
    };
  }

  return {
    racing: session.phase === "racing",
    canvas: {
      setup: session.setup,
      playerIndex: 0,
      started: session.phase !== "line",
      // LIVE on but no race yet: the offline car stays parked at the line.
      lineCue: live ? liveCue(room?.phase, secondsLeft, phone) : session.lineCue,
      tag: live ? "LIVE · PRIVATE MATCH" : session.tag,
      liveGarage: session.daily === null, // the daily races another car: the garage panel stays still
      onStartRequest: live ? noop : session.start,
      onFinish: session.finish,
      onResetRequest: session.requestReset,
      abortSignal: session.abortSignal,
      onAbort: session.abort,
      startAtMs: null,
      remote: null,
    },
  };
};