import { useRef, useState } from "react";
import { conditionOf, raceWear, type Condition, type RaceSetup, type Series, type Wear } from "@redline/shared";
import type { Bank } from "../game/bank/bank";
import { blockerFor, lineCueFor, runningSeries, seriesWonNote, tagFor, type Phase } from "../game/raceLine";
import { DEFAULT_CONFIG, createRace, rivalIdOf, type RaceConfig } from "../game/races";
import type { RaceSummary } from "../game/summary";

// Everything the screen needs about the race on the line, and every way to change it.
export type RaceSession = {
  readonly config: RaceConfig;
  readonly setup: RaceSetup;
  readonly phase: Phase;
  readonly condition: Condition;
  readonly running: Series | null; // the paid series in progress, if any
  readonly locked: boolean; // no changing picks mid-race or mid-series
  readonly lineCue: string;
  readonly tag: string;
  readonly note: string | null; // the last payout or refund
  readonly lastWear: Wear | null; // what the last race cost this car
  readonly changeConfig: (next: RaceConfig) => void;
  readonly start: () => Promise<void>;
  readonly finish: (summary: RaceSummary) => Promise<void>;
  readonly abort: (summary: RaceSummary) => Promise<void>;
};

export const useRaceSession = (bank: Bank): RaceSession => {
  const [config, setConfig] = useState<RaceConfig>(DEFAULT_CONFIG);
  const [setup, setSetup] = useState(() => createRace(DEFAULT_CONFIG, conditionOf(bank.garage, DEFAULT_CONFIG.carId)));
  const [phase, setPhase] = useState<Phase>("line");
  const [note, setNote] = useState<string | null>(null);
  const [lastWear, setLastWear] = useState<Wear | null>(null);
  const starting = useRef(false); // blocks a double tap from paying the entry twice

  const condition = conditionOf(bank.garage, config.carId);
  const running = runningSeries(bank.series);
  const line = { config, condition, credits: bank.credits, running, phase };

  // Picks in the pit. Car, distance or difficulty changes put a new race on the line.
  const changeConfig = (next: RaceConfig) => {
    setConfig(next);
    setNote(null);
    if (next.carId !== config.carId) setLastWear(null);
    const raceChanged =
      next.carId !== config.carId || next.distanceM !== config.distanceM || next.difficulty !== config.difficulty;
    if (raceChanged || phase === "done") {
      setSetup(createRace(next, conditionOf(bank.garage, next.carId)));
      setPhase("line");
    }
  };

  // The only way a race starts. Charges the entry first when it's a new paid series.
  const start = async () => {
    if (phase === "racing" || blockerFor(line) || starting.current) return;
    starting.current = true;
    try {
      const keepRival = running?.rivalCarId ?? (phase === "line" ? rivalIdOf(setup) : undefined);
      const race = createRace(config, condition, keepRival);
      const { format } = config;
      if (format !== "practice" && !running) {
        const entered = await bank.enterSeries(format, config.entry, config.difficulty, rivalIdOf(race) ?? "");
        if (!entered) return;
      }
      setNote(null);
      setSetup(race);
      setPhase("racing");
    } finally {
      starting.current = false;
    }
  };

  const finish = async (summary: RaceSummary) => {
    setPhase("done");
    setLastWear(raceWear(summary.wear, summary.finishM));
    const result = await bank.settleRace(config.carId, summary.won, summary.wear, summary.finishM);
    if (result.payout > 0 && result.series) setNote(seriesWonNote(result.series, result.payout));
    else if (result.refunded) setNote("Out of credits: the club spotted you a fresh stake");
  };

  // R mid-race. A paid series can't be walked out of; practice goes back to the line.
  const abort = async (summary: RaceSummary) => {
    if (running) return;
    if (summary.started) {
      setLastWear(raceWear(summary.wear, summary.finishM));
      await bank.addWear(config.carId, summary.wear, summary.finishM);
    }
    setSetup(createRace(config, condition));
    setPhase("line");
  };

  return {
    config,
    setup,
    phase,
    condition,
    running,
    locked: running !== null || phase === "racing",
    lineCue: lineCueFor(line),
    tag: tagFor(running),
    note,
    lastWear,
    changeConfig,
    start,
    finish,
    abort,
  };
};