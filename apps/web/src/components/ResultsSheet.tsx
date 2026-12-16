import { useState } from "react";
import type { Bank } from "../game/bank/bank";
import { seconds } from "../game/reportFormat";
import { againLabel, marginText, moneyLine } from "../game/resultText";
import type { RaceSession } from "../hooks/useRaceSession";
import { BottomSheet } from "./BottomSheet";
import { RaceReport } from "./RaceReport";
import "../styles/resultsSheet.css";

type ResultsSheetProps = {
  readonly session: RaceSession;
  readonly bank: Bank;
};

// Phone, after the finish: who won, your time, what it paid. RACE REPORT opens the full breakdown.
export const ResultsSheet = ({ session, bank }: ResultsSheetProps) => {
  const [expanded, setExpanded] = useState(false);
  const { report } = session;
  if (!report) return null; // an abandoned race has no result to show

  const money = moneyLine(session.config, bank.series, session.daily !== null, report);
  const accuracy = report.accuracy === null ? null : Math.round(report.accuracy);

  return (
    <BottomSheet title="RESULT" toggleLabel="RACE REPORT" expanded={expanded} onToggle={() => setExpanded((e) => !e)}>
      <div className={report.won ? "result-head win" : "result-head loss"}>
        <strong>{report.won ? "VICTORY" : "DEFEAT"}</strong>
        <b>{seconds(report.timeS)}</b>
        <small>{marginText(report)}</small>
      </div>

      <p className="result-line">
        {session.newBest ? <span className="new-best">NEW BEST</span> : <>BEST {session.bestS === null ? "—" : seconds(session.bestS)}</>}
        {accuracy !== null && <> · {accuracy}% SHIFT ACCURACY</>}
      </p>

      {money && (
        <div className={`result-money ${money.tone}`}>
          {money.amount && <b>{money.amount}</b>}
          <small>{money.detail}</small>
        </div>
      )}

      {expanded && (
        <RaceReport report={report} bestS={session.bestS} newBest={session.newBest} distanceM={session.setup.finishM} />
      )}

      <div className="result-actions">
        <button type="button" className="result-pit" onClick={session.requestReset}>PIT</button>
        <button type="button" className="result-again" onClick={session.start}>
          {againLabel(session.config, session.running, session.daily !== null)}
        </button>
      </div>
    </BottomSheet>
  );
};