import type { RaceConfig } from "../game/races";
import { useAccount } from "../hooks/useAccount";
import { useBest } from "../hooks/useBest";
import { BestEntry } from "./BestEntry";
import { BestResult } from "./BestResult";
import "../styles/best.css";

type BestFlowProps = {
  readonly config: RaceConfig;
};

// Racing someone's best: whichever screen you're on. The phone drawer and the desktop left panel both hold this.
// While the race runs, the entry stays (desktop) with its buttons waiting; the phone hides its drawer instead.
export const BestFlow = ({ config }: BestFlowProps) => {
  const status = useBest((s) => s.status);
  const ownerName = useBest((s) => s.ownerName);
  const close = useBest((s) => s.close);
  const signedIn = useAccount((s) => s.status === "signedIn");

  if (status === "loading") return <p className="social-empty">Loading {ownerName}'s best…</p>;
  if (status === "missing") {
    return (
      <>
        <div className="sheet-head">
          <button type="button" className="sheet-toggle" onClick={close}>{signedIn ? "← BACK" : "← PLAY"}</button>
        </div>
        <p className="social-empty">No live ¼ mile run from {ownerName} to race yet.</p>
      </>
    );
  }
  if (status === "result") return <BestResult />;
  return <BestEntry config={config} />;
};
