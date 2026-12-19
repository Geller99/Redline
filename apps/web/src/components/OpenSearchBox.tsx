import { SEARCH_MS, openSettings, potFor } from "@redline/shared";
import { carName, mmss, openSearchHead, termsLine } from "../game/liveText";
import { useAccount } from "../hooks/useAccount";
import { useMatchmaking } from "../hooks/useMatchmaking";
import { useTicker } from "../hooks/useTicker";
import "../styles/live.css";

// OPEN MATCH, searching (OpenSearch): your queue, your car IN QUEUE, "Finding a driver…" and the 15 s
// running down. No tabs meanwhile. CANCEL leaves the queue. A driver found → the room's lobby takes over.
export const OpenSearchBox = () => {
  const search = useMatchmaking((s) => s.search);
  const cancel = useMatchmaking((s) => s.cancel);
  const name = useAccount((s) => s.me?.name ?? "You");
  useTicker(search !== null); // the countdown and the bar move 5×/s

  if (!search) return null;
  const left = Math.max(0, search.endsAt - Date.now());
  const { condition } = search;

  return (
    <div className="seriesbox lobby">
      <div className="lobby-head">
        <b>{openSearchHead(search.tier, search.stake)}</b>
        <button type="button" onClick={cancel}>CANCEL</button>
      </div>
      <p className="lobby-terms">{termsLine(openSettings(search.tier, search.stake))} · pot {potFor(search.stake)}</p>
      <ul className="lobby-players">
        <li className="you">
          <span>
            <b>{name} (you)</b>
            <small>
              {carName(search.carId)}
              {condition && ` · ${Math.round(condition.engineHealth)}% / ${Math.round(condition.tireHealth)}%`}
            </small>
          </span>
          <em className="ready">IN QUEUE</em>
        </li>
      </ul>
      {/* After 0:00 a crew driver is on the way: the line stays until the room opens */}
      <p className="lobby-wait"><i />Finding a driver…<span>{mmss(left)}</span></p>
      <div className="lobby-bar"><i style={{ width: `${(left / SEARCH_MS) * 100}%` }} /></div>
    </div>
  );
};
