import type { CarProfile } from "@redline/shared";
import type { Bank } from "../game/bank/bank";
import type { RaceSession } from "../hooks/useRaceSession";
import { RacePanel } from "./RacePanel";
import { SeriesBox } from "./SeriesBox";

type ClubPanelProps = {
  readonly session: RaceSession;
  readonly bank: Bank;
};

const carLine = (car: CarProfile): string => `${car.displayName} · ${car.engineName} · ${car.drivetrain}`;

// The left panel: what you race, for how much, and against whom.
export const ClubPanel = ({ session, bank }: ClubPanelProps) => {
  const [you, rival] = session.setup.racers;

  return (
    <aside className="panel">
      <p className="panel-title">RACE CLUB</p>
      <RacePanel config={session.config} onChange={session.changeConfig} locked={session.locked} />
      <SeriesBox
        config={session.config}
        onChange={session.changeConfig}
        bank={bank}
        locked={session.locked}
        note={session.note}
      />
      {you && <p className="matchup you">07 / {carLine(you.driver.car)}</p>}
      {rival && <p className="matchup rival">21 / {carLine(rival.driver.car)}</p>}
    </aside>
  );
};