import type { CarProfile, Tier } from "@redline/shared";
import type { Bank } from "../game/bank/bank";
import type { RaceSession } from "../hooks/useRaceSession";
import { RacePanel } from "./RacePanel";
import { SeriesBox } from "./SeriesBox";
import { TracksideFeed } from "./TracksideFeed";

type ClubPanelProps = {
  readonly session: RaceSession;
  readonly bank: Bank;
};

const TIER_NUMBER: Record<Tier, number> = { street: 1, sport: 2, elite: 3 };

const carLine = (car: CarProfile): string => `${car.displayName} · ${car.engineName} · ${car.drivetrain}`;

// The left panel: what you race, for how much, against whom, and what's happened at the track.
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
        offer={session.offer} // what these picks would pay, from your form
      />
      <div className="matchups">
        {you && <p className="matchup you">07 / {carLine(you.driver.car)} · T{TIER_NUMBER[you.driver.car.tier]}</p>}
        {rival && <p className="matchup rival">21 / {carLine(rival.driver.car)}</p>}
      </div>
      {/* The trackside feed fills the rest of the panel */}
      <TracksideFeed />
    </aside>
  );
};