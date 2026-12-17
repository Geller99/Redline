import { useRef, useState } from "react";
import {
  conditionOf,
  dailyAccuracy,
  dailyMatchup,
  dayKey,
  offerFor,
  raceWear,
  type Condition,
  type DailyMatchup,
  type RaceSetup,
  type Series,
  type Wear,
} from "@redline/shared";
import type { Bank } from "../game/bank/bank";
import { REFUND_ENTRY, dailyExtras, forfeitEntry, raceEntry, seriesText } from "../game/feedText";
import type { RaceReport } from "../game/report";
import {
  blockerFor,
  dailyNote,
  lineCueFor,
  runningSeries,
  seriesWonNote,
  tagFor,
  type Phase,
} from "../game/raceLine";
import { DEFAULT_CONFIG, createDailyRace, createRace, dailyConfig, rivalIdOf, type RaceConfig } from "../game/races";
import type { RaceSummary } from "../game/summary";
import { useBestTimes } from "./useBestTimes";
import { useLiveRace } from "./useLiveRace";
import { useTrackside } from "./useTrackside";

// Everything the screen needs about the race on the line, and every way to change it.
export type RaceSession = {
  readonly config: RaceConfig;
  readonly setup: RaceSetup;
  readonly phase: Phase;
  readonly condition: Condition;
  readonly running: Series | null; // the paid series in progress, if any
  readonly offer: number | null; // what winning would pay back with your current form; null if nothing's at stake
  readonly locked: boolean; // no changing picks mid-race or mid-series
  readonly lineCue: string;
  readonly tag: string;
  readonly note: string | null; // the last payout, refund or daily reward
  readonly lastWear: Wear | null; // what the last race cost this car
  readonly heat: number | null; // engine temp where your last race ended; null before the first
  readonly report: RaceReport | null; // the last finished race, for this car and track
  readonly bestS: number | null; // your record for the current car, distance and difficulty
  readonly newBest: boolean; // the last finish set that record
  readonly todaysDaily: DailyMatchup; // today's matchup, for the daily card
  readonly daily: DailyMatchup | null; // today's daily, when it's the race on the line
  readonly dailyDone: boolean; // today's reward is already claimed
  readonly canEnterDaily: boolean;
  readonly enterDaily: () => void;
  readonly changeConfig: (next: RaceConfig) => void;
  readonly start: () => Promise<void>;
  readonly finish: (summary: RaceSummary) => Promise<void>;
  readonly requestReset: () => void; // ↻ or R
  readonly confirmingForfeit: boolean; // the "forfeit this series?" dialog is open
  readonly confirmForfeit: () => Promise<void>;
  readonly cancelForfeit: () => void;
  readonly abortSignal: number; // bumped to tell the canvas to end the race in progress
  readonly abort: (summary: RaceSummary) => Promise<void>; // the canvas's answer
};

export const useRaceSession = (bank: Bank): RaceSession => {
  const [config, setConfig] = useState<RaceConfig>(DEFAULT_CONFIG);
  const [setup, setSetup] = useState(() => createRace(DEFAULT_CONFIG, conditionOf(bank.garage, DEFAULT_CONFIG.carId)));
  const [phase, setPhase] = useState<Phase>("line");
  const [note, setNote] = useState<string | null>(null);
  const [lastWear, setLastWear] = useState<Wear | null>(null);
  const [report, setReport] = useState<RaceReport | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [daily, setDaily] = useState<DailyMatchup | null>(null);
  const [heat, setHeat] = useState<number | null>(null);
  const [abortSignal, setAbortSignal] = useState(0);
  const [confirmingForfeit, setConfirmingForfeit] = useState(false);
  const bests = useBestTimes();
  const post = useTrackside((s) => s.post); // feed writer only: this hook never re-renders on new lines
  const clearLive = useLiveRace((s) => s.clear); // hands the live wear and temp over to the bank and session
  const starting = useRef(false); // blocks a double tap from paying the entry twice
  const forfeiting = useRef(false); // the race being aborted also forfeits the series

  const today = dayKey(new Date());
  const todaysDaily = dailyMatchup(today);
  const dailyDone = bank.dailyDay === today;
  const condition = conditionOf(bank.garage, config.carId);
  const running = runningSeries(bank.series);
  // What these picks would pay back if you enter now: priced from your form at this difficulty.
  const offer = daily || config.format === "practice"
    ? null
    : offerFor(bank.form, config.entry, config.difficulty, config.format);
  const line = { config, condition, credits: bank.credits, running, phase, daily: daily !== null, offer };
  // Best times and the report go by the race actually on the line.
  const raceConfig = daily ? dailyConfig(daily) : config;

  // A fresh race with your own picks at the line (a new rival too).
  const backToLine = (next: RaceConfig) => {
    setDaily(null);
    setSetup(createRace(next, conditionOf(bank.garage, next.carId)));
    setPhase("line");
  };

  // Picks in the pit. Car, distance or difficulty changes put a new race on the line.
  const changeConfig = (next: RaceConfig) => {
    setConfig(next);
    setNote(null);
    if (next.carId !== config.carId) setLastWear(null);
    const raceChanged =
      next.carId !== config.carId || next.distanceM !== config.distanceM || next.difficulty !== config.difficulty;
    if (raceChanged) {
      setReport(null);
      setNewBest(false);
    }
    if (daily || raceChanged || phase === "done") backToLine(next);
  };

  // Puts today's daily on the line. The player still taps the track to start it.
  const canEnterDaily = !dailyDone && running === null && phase !== "racing";
  const enterDaily = () => {
    if (!canEnterDaily) return;
    setDaily(todaysDaily);
    setSetup(createDailyRace(todaysDaily));
    setPhase("line");
    setNote(null);
    setReport(null);
    setNewBest(false);
  };

  // The only way a race starts. Charges the entry first when it's a new paid series.
  const start = async () => {
    if (phase === "racing" || blockerFor(line) || starting.current) return;
    if (daily) {
      if (phase === "done") return backToLine(config); // one run a day: the next tap brings your car back
      setNote(null);
      setPhase("racing");
      return;
    }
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

  // A daily costs nothing and wears nothing: it only pays, once a day.
  const finishDaily = async (summary: RaceSummary, matchup: DailyMatchup) => {
    const scores = summary.report?.shifts.map((s) => s.score) ?? [];
    const accuracy = dailyAccuracy(scores, summary.report?.launch?.score ?? 0);
    const reward = await bank.claimDaily(matchup.day, accuracy, summary.won);
    setNote(dailyNote(reward, accuracy));
    post(raceEntry(summary.won, matchup.carId, summary.report?.timeS ?? null, dailyExtras(reward))); // trackside line
  };

  const finish = async (summary: RaceSummary) => {
    setPhase("done");
    setReport(summary.report);
    setNewBest(summary.report ? bests.record(raceConfig, summary.report.timeS) : false);
    if (daily) return finishDaily(summary, daily);
    setHeat(summary.heat);
    setLastWear(raceWear(summary.wear, summary.finishM));
    // Clear the live wear in the same tick the bank saves it, so the tiles never count it twice.
    clearLive();
    // The difficulty goes along so the bank can update your form and win-rate stats.
    const result = await bank.settleRace(config.carId, config.difficulty, summary.won, summary.wear, summary.finishM);
    if (result.payout > 0 && result.series) setNote(seriesWonNote(result.series, result.payout));
    else if (result.refunded) setNote("Out of credits: the club spotted you a fresh stake");
    // Only a race inside a paid series has a score to report; practice has nothing at stake.
    const extras = running && result.series ? [seriesText(result.series)] : [];
    post(raceEntry(summary.won, config.carId, summary.report?.timeS ?? null, extras)); // trackside line
    if (result.refunded) post(REFUND_ENTRY); // went broke: say the club stepped in
  };

  // ↻ or R. Mid-series, going back to the line means forfeiting, so ask first (V19 did too).
  const requestReset = () => {
    if (running) return setConfirmingForfeit(true);
    if (phase === "racing") return setAbortSignal((n) => n + 1); // the canvas answers with abort()
    backToLine(config);
  };

  const cancelForfeit = () => setConfirmingForfeit(false);

  const confirmForfeit = async () => {
    setConfirmingForfeit(false);
    if (!running) return backToLine(config); // the series ended while the dialog was open
    if (phase === "racing") {
      forfeiting.current = true;
      return setAbortSignal((n) => n + 1);
    }
    await bank.forfeitSeries();
    setNote("SERIES FORFEITED · entry lost");
    post(forfeitEntry(running.entry)); // trackside line
    backToLine(config);
  };

  // The canvas handing back a race that was cut short. Wear still counts; a daily never counted.
  const abort = async (summary: RaceSummary) => {
    if (daily) return backToLine(config);
    clearLive(); // the race is over either way; the bank takes it from here
    if (summary.started) {
      setHeat(summary.heat);
      setLastWear(raceWear(summary.wear, summary.finishM));
      await bank.addWear(config.carId, summary.wear, summary.finishM);
    }
    if (forfeiting.current) {
      forfeiting.current = false;
      await bank.forfeitSeries();
      setNote("SERIES FORFEITED · entry lost");
      if (running) post(forfeitEntry(running.entry)); // trackside line
    }
    backToLine(config);
  };

  return {
    config,
    setup,
    phase,
    condition,
    running,
    offer,
    locked: running !== null || phase === "racing",
    lineCue: lineCueFor(line),
    tag: tagFor(running, daily !== null),
    note,
    lastWear,
    heat,
    report,
    bestS: bests.bestFor(raceConfig),
    newBest,
    todaysDaily,
    daily,
    dailyDone,
    canEnterDaily,
    enterDaily,
    changeConfig,
    start,
    finish,
    requestReset,
    confirmingForfeit,
    confirmForfeit,
    cancelForfeit,
    abortSignal,
    abort,
  };
};