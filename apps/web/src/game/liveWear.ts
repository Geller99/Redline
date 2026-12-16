import { raceWear, type Condition, type RaceRun, type Wear } from "@redline/shared";

// Live wear for the garage panel while a race runs.
// The bank bills a fixed toll per race at the finish. Here we bill it in equal chunks instead:
// one at the launch, one at each upshift, and the last at the finish line. So the tiles tick
// down on every shift, and by the finish they match exactly what the bank charges.

const NO_WEAR: Wear = { engine: 0, tires: 0 };

// This race's wear so far: the chunks of base toll billed up to now, plus driving wear
// (wheelspin, over-revs, NOS), which the sim already counts as it happens.
export const liveWear = (run: RaceRun, playerIndex: number): Wear => {
  const me = run.racers[playerIndex];
  if (!me) return NO_WEAR;
  const { state } = me;
  const gears = me.racer.driver.gearing.gears.length;
  const chunks = gears + 1; // launch + (gears − 1) upshifts + finish line
  const events = (state.launchResult ? 1 : 0) + state.shifts.length;
  // Capped below the last chunk: a downshift and re-shift adds an extra upshift, but only the finish bills the rest.
  const share = state.finishTimeS !== null ? 1 : Math.min(events, gears) / chunks;
  const base = raceWear(NO_WEAR, run.setup.finishM); // raceWear with zero driving wear = just the toll
  return {
    engine: base.engine * share + state.wear.engine,
    tires: base.tires * share + state.wear.tires,
  };
};

// The garage's condition with this race's wear taken off, never below 0.
export const wornCondition = (condition: Condition, wear: Wear): Condition => ({
  ...condition,
  engineHealth: Math.max(0, condition.engineHealth - wear.engine),
  tireHealth: Math.max(0, condition.tireHealth - wear.tires),
});