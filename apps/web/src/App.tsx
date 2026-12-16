import { useRef, useState } from "react";
import { canRace, conditionOf, isSeriesOver, type CarProfile, type Series } from "@redline/shared";
import { RaceCanvas } from "./components/RaceCanvas";
import { RacePanel } from "./components/RacePanel";
import { SeriesBox } from "./components/SeriesBox";
import { useLocalBank } from "./game/bank/useLocalBank";
import { DEFAULT_CONFIG, FORMAT_LABELS, createRace, rivalIdOf, type RaceConfig } from "./game/races";
import type { RaceSummary } from "./game/summary";

type Phase = "line" | "racing" | "done";

const carLine = (car: CarProfile): string => `${car.displayName} · ${car.engineName} · ${car.drivetrain}`;

const score = (series: Series): string => `${series.wins}–${series.losses}`;

export const App = () => {
  const bank = useLocalBank();
  const [config, setConfig] = useState<RaceConfig>(DEFAULT_CONFIG);
  const [setup, setSetup] = useState(() => createRace(DEFAULT_CONFIG, conditionOf(bank.garage, DEFAULT_CONFIG.carId)));
  const [phase, setPhase] = useState<Phase>("line");
  const [note, setNote] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const starting = useRef(false); // blocks a double tap from paying the entry twice

  const condition = conditionOf(bank.garage, config.carId);
  const running = bank.series && !isSeriesOver(bank.series) ? bank.series : null;
  const paid = config.format !== "practice";
  const [you, rival] = setup.racers;

  // Why a tap can't start a race right now, if it can't.
  const blocker = !canRace(condition)
    ? "SERVICE REQUIRED · REPAIR IN GARAGE"
    : paid && !running && bank.credits < config.entry
      ? "NOT ENOUGH CREDITS"
      : null;

  // What's at stake, said on the track itself so nobody bets with the panel hidden.
  const stakes = running
    ? ` · ${FORMAT_LABELS[running.format].toUpperCase()} · ${score(running)}`
    : paid
      ? ` · ${config.entry} CR ENTRY · ${FORMAT_LABELS[config.format].toUpperCase()}`
      : "";
  const lineCue = blocker ?? `TAP TRACK TO ${phase === "done" ? "RACE AGAIN" : "START"}${stakes}`;
  const tag = `OFFLINE · ${running ? `${FORMAT_LABELS[running.format].toUpperCase()} · ${score(running)}` : "PRACTICE"}`;

  // Picks in the pit. Car, distance or difficulty changes put a new race on the line.
  const changeConfig = (next: RaceConfig) => {
    setConfig(next);
    setNote(null);
    const raceChanged =
      next.carId !== config.carId || next.distanceM !== config.distanceM || next.difficulty !== config.difficulty;
    if (raceChanged || phase === "done") {
      setSetup(createRace(next, conditionOf(bank.garage, next.carId)));
      setPhase("line");
    }
  };

  // The only way a race starts. Charges the entry first when it's a new paid series.
  const handleStartRequest = async () => {
    if (phase === "racing" || blocker || starting.current) return;
    starting.current = true;
    try {
      const keepRival = running?.rivalCarId ?? (phase === "line" ? rivalIdOf(setup) : undefined);
      const race = createRace(config, condition, keepRival);
      const { format } = config;
      if (format !== "practice" && !running) {
        const entered = await bank.enterSeries(format, config.entry, rivalIdOf(race) ?? "");
        if (!entered) return;
      }
      setNote(null);
      setSetup(race);
      setPhase("racing");
    } finally {
      starting.current = false;
    }
  };

  const handleFinish = async (summary: RaceSummary) => {
    setPhase("done");
    const result = await bank.settleRace(config.carId, summary.won, summary.wear, summary.finishM);
    if (result.payout > 0 && result.series) setNote(`SERIES WON · ${score(result.series)} · +${result.payout} CR`);
    else if (result.refunded) setNote(`Out of credits: the club spotted you a fresh stake`);
  };

  // R mid-race. A paid series can't be walked out of; practice goes back to the line.
  const handleAbort = async (summary: RaceSummary) => {
    if (running) return;
    if (summary.started) await bank.addWear(config.carId, summary.wear, summary.finishM);
    setSetup(createRace(config, condition));
    setPhase("line");
  };

  return (
    <main className={phase === "racing" ? "shell racing" : "shell"}>
      <header className="shell-header">
        <h1>
          RED<b>LINE</b>
        </h1>
        <small>SHIFT CLUB</small>
        <button type="button" className="sound-toggle" onClick={() => setMuted((m) => !m)}>
          {muted ? "♪ OFF" : "♪ ON"}
        </button>
      </header>

      <aside className="panel">
        <p className="panel-title">RACE CLUB</p>
        <RacePanel config={config} onChange={changeConfig} locked={running !== null || phase === "racing"} />
        <SeriesBox
          config={config}
          onChange={changeConfig}
          bank={bank}
          locked={running !== null || phase === "racing"}
          note={note}
        />
        {you && <p className="matchup you">07 / {carLine(you.driver.car)}</p>}
        {rival && <p className="matchup rival">21 / {carLine(rival.driver.car)}</p>}
      </aside>

      <section className="stage">
        <RaceCanvas
          setup={setup}
          playerIndex={0}
          started={phase !== "line"}
          lineCue={lineCue}
          tag={tag}
          muted={muted}
          onStartRequest={handleStartRequest}
          onFinish={handleFinish}
          onAbort={handleAbort}
        />
      </section>

      <aside className="panel">
        <p className="panel-title">RACE REPORT</p>
      </aside>
    </main>
  );
};