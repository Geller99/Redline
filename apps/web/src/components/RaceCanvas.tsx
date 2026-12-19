import { useCallback, useEffect, useRef, useState } from "react";
import {
  COUNTDOWN_SECONDS,
  addInput,
  advanceRace,
  isRaceOver,
  raceTimeS,
  startRace,
  type InputType,
  type RaceInput,
  type RaceRun,
  type RaceSetup,
} from "@redline/shared";
import { playCue } from "../game/audio/cues";
import { createSoundSystem, resumeSound, silenceEngines, updateEngines, type SoundSystem } from "../game/audio/sound";
import { NO_CONTROLS, controlsFor, sameControls, type Controls } from "../game/controls";
import { createEffects, showVerdict, updateEffects, type Verdict } from "../game/effects";
import { layoutFor } from "../game/layout";
import { withRemoteTaps } from "../game/rollback";
import type { Remote } from "../live/remote";
import { liveWear } from "../game/liveWear";
import { createFeedWatch, watchRace } from "../game/raceFeed";
import { WORLD_W } from "../game/draw/primitives";
import { drawFrame, fitCanvas, worldHeight } from "../game/render";
import { summarize, type RaceSummary } from "../game/summary";
import { useClip } from "../hooks/useClip";
import { useLiveGears } from "../hooks/useLiveGears";
import { useLiveRace } from "../hooks/useLiveRace";
import { useTrackside } from "../hooks/useTrackside";

type Action = "tap" | "nos" | "downshift" | "restart";

const KEY_ACTIONS: Partial<Record<string, Action>> = {
  Space: "tap",
  ArrowUp: "tap",
  KeyN: "nos",
  ArrowDown: "downshift",
  KeyR: "restart",
};

// Race time on the page's clock: starts at -3 so the countdown plays first.
const raceClockS = (startedAtMs: number, nowMs: number): number =>
  (nowMs - startedAtMs) / 1000 - COUNTDOWN_SECONDS;

const GHOST_AFTER_MS = 500; // live: an opponent silent this long greys out
const FILM_AFTER_S = 2.5; // live: keep filming this long after the verdict shows, so the video ends on it

type RaceCanvasProps = {
  readonly setup: RaceSetup;
  readonly playerIndex: number;
  readonly started: boolean; // App decides when the countdown may begin
  readonly lineCue: string;
  readonly tag: string;
  readonly muted: boolean;
  readonly liveGarage: boolean; // false for the daily: it races another car, so the garage stays still
  readonly coveredPx: number; // CSS px hidden at the bottom by a phone sheet; the camera lifts the cars above it
  readonly onStartRequest: () => void; // tapped at the line, or after the finish
  readonly onFinish: (summary: RaceSummary) => void;
  readonly onResetRequest: () => void; // R pressed: App decides (it may ask to confirm a forfeit)
  readonly abortSignal: number; // App bumps this to end the race in progress
  readonly onAbort: (summary: RaceSummary) => void; // answers abortSignal with the race so far
  readonly startAtMs?: number | null; // live: when the countdown begins (performance.now() time), set by the server
  readonly remote?: Remote | null; // live: the opponent's taps and heartbeats
  readonly onInput?: (input: RaceInput) => void; // live: each of your taps, to send to the server
  readonly verdict?: Verdict | null; // live: the referee's VICTORY/DEFEAT, once the server sends it
  readonly record?: boolean; // live: film the race for SHARE VIDEO
  readonly ghost?: boolean; // Beat My Run: the other car is a saved run (see-through, dashed outline)
  readonly labels?: readonly string[]; // names over the cars at the finish, by racer
  readonly spectate?: boolean; // a replay: taps don't drive anything (a tap at the line or after the finish still asks to start)
  readonly trackside?: boolean; // false: this race stays out of Trackside and the garage tiles (best races, replays)
};

export const RaceCanvas = (props: RaceCanvasProps) => {
  const { setup, playerIndex, started, muted } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef<RaceRun | null>(null);
  const startedAtRef = useRef(0);
  const waitingRef = useRef(true); // at the line until App says go
  const soundRef = useRef<SoundSystem | null>(null);
  const coverRef = useRef(0); // world units, eased toward coveredPx so the camera glides instead of jumping
  const [controls, setControls] = useState<Controls>(NO_CONTROLS);

  // The loop and key handler are set up once per race, but must always see the newest
  // props (callbacks and cue text change every render). A ref updated after each render does that.
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  // Audio lives as long as this component, across races. Closed on unmount.
  useEffect(() => {
    const sound = createSoundSystem();
    soundRef.current = sound;
    return () => {
      soundRef.current = null;
      sound?.ctx.close().catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (soundRef.current) soundRef.current.muted = muted;
  }, [muted]);

  // The race loop: outside React's rendering, restarts whenever the setup changes.
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let run = startRace(setup); // let: a late opponent tap swaps in a rebuilt run (rollback)
    const fx = createEffects(run.racers.length);
    const opponentIndex = playerIndex === 0 ? 1 : 0;
    const feedWatch = createFeedWatch(run.racers.length); // live trackside lines for this race
    useLiveRace.getState().clear(); // new race on the line: nothing worn yet
    runRef.current = run;
    waitingRef.current = true;
    let reported = false;
    let frameId = 0;
    let filmUntilS: number | null = null; // when to stop filming, once the verdict is up

    const frame = (nowMs: number) => {
      const clockS = nowMs / 1000;
      const screen = fitCanvas(canvas);
      const waiting = waitingRef.current;
      const targetCover = (latest.current.coveredPx * WORLD_W) / screen.width;
      coverRef.current += (targetCover - coverRef.current) * 0.15;
      const layout = layoutFor(run, playerIndex, worldHeight(screen), coverRef.current);
      const { remote } = latest.current;
      if (!waiting && remote) {
        // Live: the opponent's taps since last frame go in; a late one rebuilds the race (see rollback.ts).
        const taps = remote.drain();
        if (taps.length > 0) {
          run = withRemoteTaps(run, opponentIndex, taps, raceClockS(startedAtRef.current, nowMs));
          runRef.current = run;
        }
      }
      if (!waiting) {
        advanceRace(run, raceClockS(startedAtRef.current, nowMs));
        updateEffects(fx, run, playerIndex, layout, clockS, !remote); // live: the verdict is the referee's, below
      }
      const { verdict, record } = latest.current;
      if (remote && verdict && !fx.sawRaceOver) showVerdict(fx, verdict, clockS);
      // The video ends a moment after the verdict, so it's in the clip.
      if (record && fx.sawRaceOver) {
        filmUntilS ??= clockS + FILM_AFTER_S;
        if (clockS >= filmUntilS) useClip.getState().finish();
      }
      // Live: each car's gear, for the room card ("G4").
      if (remote) useLiveGears.getState().show(run.racers.map((r) => r.state.gear));
      // Live panels. The loop isn't React, so it writes to the Zustand stores with getState().
      // Stops once the finish is reported: from then on the bank and the session own it.
      if (!waiting && !reported && latest.current.trackside !== false) {
        const me = run.racers[playerIndex]?.state;
        // Garage panel: wear so far plus engine temp, straight from the sim.
        if (latest.current.liveGarage && me) useLiveRace.getState().show(liveWear(run, playerIndex), me.heat);
        const { post } = useTrackside.getState();
        for (const line of watchRace(feedWatch, run, playerIndex)) post(line);
      }
      const { lineCue, tag, coveredPx, ghost, labels, spectate } = latest.current;
      // Grey the opponent out after 0.5 s of silence, but only once the green is lit and they're still racing.
      const opponent = run.racers[opponentIndex]?.state;
      // A crew car is the sim's own AI: it sends nothing, so silence means nothing.
      const rivalIsAi = run.racers[opponentIndex]?.racer.kind === "ai";
      const rivalGhost = remote !== undefined && remote !== null && run.green && opponent?.finishTimeS === null && !rivalIsAi
        && Date.now() - remote.lastHeardAt() > GHOST_AFTER_MS;
      // GapCam: the mark shows only while the recorder is really filming this race (not on a browser that can't).
      const gapCam = useClip.getState().status === "recording";
      drawFrame(ctx, run, playerIndex, layout, screen, clockS, fx, { waiting, lineCue, tag, sheetOpen: coveredPx > 0, rivalGhost, ghost, labels, spectate, gapCam });
      const sound = soundRef.current;
      const cues = fx.sounds.splice(0); // take this frame's cues and empty the queue
      if (sound && waiting) silenceEngines(sound);
      if (sound && !waiting) {
        updateEngines(sound, run, playerIndex, clockS);
        for (const cue of cues) playCue(sound, cue);
      }
      if (!waiting && !reported && isRaceOver(run)) {
        reported = true; // exactly once per race
        latest.current.onFinish(summarize(run, playerIndex));
      }
      const next = controlsFor(run, playerIndex);
      setControls((prev) => (sameControls(prev, next) ? prev : next)); // same object back = no re-render
      frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(frameId);
      runRef.current = null;
      useClip.getState().finish(); // the race left the screen: keep what was filmed
    };
  }, [setup, playerIndex]);

  // App said go: start the countdown. Declared after the loop effect so it runs after it.
  // Live races start at the server's moment (startAtMs), so both phones count down together.
  const { startAtMs } = props;
  useEffect(() => {
    if (!started) return;
    waitingRef.current = false;
    startedAtRef.current = startAtMs ?? performance.now();
    const sound = soundRef.current;
    if (sound) resumeSound(sound); // a rematch starts with no tap on the track, so wake the audio here
    // Live: start filming now, from the line through the countdown to the verdict, with the race's sound.
    if (latest.current.record && canvasRef.current) useClip.getState().start(canvasRef.current, sound?.tap?.stream ?? null);
  }, [setup, started, startAtMs]);

  // App asked to end the race (↻ or R): hand back what happened so far, wear included.
  const { abortSignal } = props;
  const handledSignal = useRef(abortSignal);
  useEffect(() => {
    if (abortSignal === handledSignal.current) return;
    handledSignal.current = abortSignal;
    const run = runRef.current;
    if (!run || waitingRef.current || isRaceOver(run)) return;
    latest.current.onAbort(summarize(run, playerIndex));
  }, [abortSignal, playerIndex]);

  // Turns a player action into a timestamped input.
  const act = useCallback(
    (action: Action) => {
      const run = runRef.current;
      if (!run) return;
      if (soundRef.current) resumeSound(soundRef.current); // a tap is what lets the browser play audio

      if (action === "restart") {
        latest.current.onResetRequest();
        return;
      }
      // At the line or after the finish, a tap asks App to start; App checks credits and condition.
      if (waitingRef.current || isRaceOver(run)) {
        if (action === "tap") latest.current.onStartRequest();
        return;
      }
      if (latest.current.spectate) return; // a replay drives itself

      const now = raceClockS(startedAtRef.current, performance.now());
      advanceRace(run, now); // catch the race up to this exact moment first
      const t = Math.max(now, raceTimeS(run)); // never earlier than what's already simulated
      const type: InputType = action === "tap" ? (t < 0 ? "launch" : "shift") : action;
      const input = { t, type };
      if (addInput(run, playerIndex, input)) latest.current.onInput?.(input); // live: off to the server too
    },
    [playerIndex],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // Typing in a field (your name, a room code) isn't driving.
      if (event.target instanceof HTMLElement && event.target.closest("input, select, textarea")) return;
      const action = KEY_ACTIONS[event.code];
      if (!action || event.repeat) return;
      event.preventDefault();
      act(action);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [act]);

  return (
    <div className="race">
      <canvas ref={canvasRef} className="race-canvas" onPointerDown={() => act("tap")} />
      <div className="race-buttons">
        {controls.showDownshift && (
          <button type="button" className="down" onClick={() => act("downshift")}>− DOWN</button>
        )}
        <button
          type="button"
          className={controls.nosFiring ? "nos firing" : "nos"}
          disabled={!controls.nosEnabled}
          onClick={() => act("nos")}
        >
          {controls.nosLabel}
        </button>
      </div>
    </div>
  );
};