import type { Bank } from "../game/bank/bank";
import type { RaceSession } from "../hooks/useRaceSession";
import { PitSheet } from "./PitSheet";
import { ResultsSheet } from "./ResultsSheet";
import "../styles/bottomSheet.css";

type PhoneSheetsProps = {
  readonly session: RaceSession;
  readonly bank: Bank;
  readonly slotRef: (element: HTMLElement | null) => void; // lets App measure how much track is covered
};

// Phone: the pit sheet at the line, the results sheet after the finish, nothing while racing.
export const PhoneSheets = ({ session, bank, slotRef }: PhoneSheetsProps) => (
  <div className="sheet-slot" ref={slotRef}>
    {session.phase === "line" && <PitSheet session={session} bank={bank} />}
    {session.phase === "done" && <ResultsSheet session={session} bank={bank} />}
  </div>
);