import { ENTRY_FEES, potFor } from "@redline/shared";
import { useLiveMode } from "../hooks/useLiveMode";
import { useLiveRoom } from "../hooks/useLiveRoom";
import type { RaceConfig } from "../game/races";
import { pick } from "./pickers/pick";
import "../styles/live.css";

type LivePanelProps = {
  readonly config: RaceConfig;
  readonly onChange: (next: RaceConfig) => void;
};

// The left panel's live box with no room yet: mode and entry, the money (wallet · stake · pot), START GAME.
// One 12px rhythm top to bottom; open matchmaking is listed but greyed out until it exists.
export const LivePanel = ({ config, onChange }: LivePanelProps) => {
  const wallet = useLiveRoom((s) => s.wallet);
  const openDialog = useLiveMode((s) => s.openDialog);
  const short = wallet !== null && wallet < config.entry;

  return (
    <div className="seriesbox live-box">
      <div className="lb-fields">
        <label className="lb-field">
          <span>MODE</span>
          <select defaultValue="private" onChange={(e) => e.currentTarget.blur()}>
            <option value="private">Private match</option>
            <option value="open" disabled>Open matchmaking · SOON</option>
          </select>
        </label>
        <label className="lb-field">
          <span>ENTRY</span>
          <select value={config.entry} onChange={(e) => pick(e, { ...config, entry: Number(e.currentTarget.value) }, onChange)}>
            {ENTRY_FEES.map((fee) => (
              <option key={fee} value={fee}>{fee} CR</option>
            ))}
          </select>
        </label>
      </div>

      <div className="lb-stats">
        <div><span>WALLET</span><b>{wallet === null ? "—" : wallet.toLocaleString()}</b></div>
        <div><span>STAKE</span><b>{config.entry}</b></div>
        <div><span>POT</span><b className="pot">{potFor(config.entry)}</b></div>
      </div>

      <button type="button" className="live-cta compact" disabled={short} onClick={() => openDialog("choose")}>
        START GAME
      </button>
      {short && <p className="lb-note">Not enough live credits for this entry</p>}
    </div>
  );
};