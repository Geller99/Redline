import type { Bank } from "../game/bank/bank";
import type { RaceSession } from "../hooks/useRaceSession";
import { DailyCard } from "./DailyCard";
import { Garage } from "./Garage";
import { RaceReport } from "./RaceReport";

type RightPanelProps = {
  readonly session: RaceSession;
  readonly bank: Bank;
};

// Desktop right column: garage, race report, daily challenge.
export const RightPanel = ({ session, bank }: RightPanelProps) => (
  <aside className="panel">
    <Garage
      bank={bank}
      carId={session.config.carId}
      condition={session.condition}
      lastWear={session.lastWear}
      heat={session.heat}
      busy={session.phase === "racing"}
    />
    <RaceReport
      report={session.report}
      bestS={session.bestS}
      newBest={session.newBest}
      distanceM={session.config.distanceM}
    />
    <DailyCard
      matchup={session.todaysDaily}
      done={session.dailyDone}
      active={session.daily !== null}
      disabled={!session.canEnterDaily}
      onEnter={session.enterDaily}
    />
  </aside>
);