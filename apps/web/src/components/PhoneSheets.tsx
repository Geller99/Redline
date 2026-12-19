import type { Bank } from "../game/bank/bank";
import { useBest } from "../hooks/useBest";
import { useLiveMode } from "../hooks/useLiveMode";
import type { RaceSession } from "../hooks/useRaceSession";
import { BestSheet } from "./BestSheet";
import { LiveSheet } from "./LiveSheet";
import { PitSheet } from "./PitSheet";
import { ResultsSheet } from "./ResultsSheet";
import "../styles/bottomSheet.css";

type PhoneSheetsProps = {
  readonly session: RaceSession;
  readonly bank: Bank;
  readonly slotRef: (element: HTMLElement | null) => void; // lets App measure how much track is covered
};

// Phone: the pit sheet at the line, the results sheet after the finish, nothing while racing.
// LIVE on: the live sheet instead (it hides itself during a live race).
// Racing someone's best (LIVE on or off): the best race's drawer instead of either.
export const PhoneSheets = ({ session, bank, slotRef }: PhoneSheetsProps) => {
  const live = useLiveMode((s) => s.live);
  const best = useBest((s) => s.status !== null);
  if (best) {
    return (
      <div className="sheet-slot" ref={slotRef}>
        <BestSheet config={session.config} />
      </div>
    );
  }
  return (
    <div className="sheet-slot" ref={slotRef}>
      {live && <LiveSheet session={session} />}
      {!live && session.phase === "line" && <PitSheet session={session} bank={bank} />}
      {!live && session.phase === "done" && <ResultsSheet session={session} bank={bank} />}
    </div>
  );
};