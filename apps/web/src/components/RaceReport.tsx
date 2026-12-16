import type { RaceReport as Report } from "../game/report";
import { LAUNCH_LABELS, distanceLabel, seconds } from "../game/reportFormat";
import { ShiftRow } from "./ShiftRow";
import "../styles/card.css";
import "../styles/raceReport.css";

type RaceReportProps = {
  readonly report: Report | null; // null until you finish a race: then the card shows only BEST, like V19
  readonly bestS: number | null; // your record for this car, distance and difficulty
  readonly newBest: boolean; // the last race set that record
  readonly distanceM: number;
};

// V19's right-panel card: the result, how you drove, and every shift.
export const RaceReport = ({ report, bestS, newBest, distanceM }: RaceReportProps) => (
  <section className="card race-report">
    <div className="card-head">
      <span>RACE REPORT</span>
      <span className="tag">{distanceLabel(distanceM)}</span>
    </div>
    <div className="record">
      BEST <b>{bestS === null ? "—" : seconds(bestS)}</b>
      {newBest && <span className="new-best"> NEW BEST</span>}
    </div>

    {report && (
      <div className="results">
        <strong>
          You {seconds(report.timeS)} · Rival {report.rivalTimeS === null ? "DNF" : seconds(report.rivalTimeS)}
        </strong>
        <div>
          {report.perfectShifts}/{report.shifts.length} perfect
          {report.accuracy !== null && ` · ${report.accuracy.toFixed(1)}% mean accuracy`}
        </div>
        {report.launch && (
          <div className={report.launch.quality === "perfect" ? "launch good" : "launch bad"}>
            {LAUNCH_LABELS[report.launch.quality]} · +{report.launch.score} pts
          </div>
        )}
        <div>
          Performance: {report.points} pts · NOS {report.nosUsed ? "USED" : "UNUSED"} · Peak heat {report.peakHeat}%
        </div>
        <div className="telemetry">
          {report.shifts.map((shift, i) => (
            <ShiftRow key={i} shift={shift} />
          ))}
        </div>
      </div>
    )}
  </section>
);