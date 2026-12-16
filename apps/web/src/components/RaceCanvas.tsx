import { useEffect, useRef } from "react";
import { COUNTDOWN_SECONDS, advanceRace, startRace, type RaceSetup } from "@redline/shared";
import { drawFrame, fitCanvas } from "../game/render";

type RaceCanvasProps = {
  readonly setup: RaceSetup;
  readonly playerIndex: number;
};

export const RaceCanvas = ({ setup, playerIndex }: RaceCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const run = startRace(setup);
    const startedAtMs = performance.now();
    let frameId = 0;

    const frame = (nowMs: number) => {
      // Race time starts at -3 so the countdown plays first.
      const raceTime = (nowMs - startedAtMs) / 1000 - COUNTDOWN_SECONDS;
      advanceRace(run, raceTime);
      drawFrame(ctx, run, playerIndex, fitCanvas(canvas, ctx), nowMs / 1000);
      frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);

    return () => cancelAnimationFrame(frameId);
  }, [setup, playerIndex]);

  return <canvas ref={canvasRef} className="race-canvas" />;
};