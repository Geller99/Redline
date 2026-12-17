import type { Bank } from "../game/bank/bank";
import { useLiveRoom } from "../hooks/useLiveRoom";
import type { RaceSession } from "../hooks/useRaceSession";
import { DailyCard } from "./DailyCard";
import { Garage } from "./Garage";
import { RaceReport } from "./RaceReport";

type RightPanelProps = {
  readonly session: RaceSession;
  readonly bank: Bank;
};

// Desktop right column: garage, race report, daily challenge.
// In a live room the garage shows your live car (its condition is the server's), with no repairs.
export const RightPanel = ({ session, bank }: RightPanelProps) => {
  const room = useLiveRoom((s) => s.room);
  const liveCar = room?.players[room.you];
  return (
    <aside className="panel">
      <Garage
        bank={bank}
        carId={liveCar?.carId ?? session.config.carId}
        condition={liveCar?.condition ?? session.condition}
        lastWear={liveCar ? null : session.lastWear}
        heat={liveCar ? null : session.heat}
        busy={session.phase === "racing" || liveCar !== undefined}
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
};