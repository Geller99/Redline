import { useEffect, useState } from "react";
import { liveResultText } from "../game/liveText";
import { seconds } from "../game/reportFormat";
import { shareClip, type ShareOutcome } from "../live/share";
import { useClip } from "../hooks/useClip";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { RaceReport } from "./RaceReport";
import { RankBar } from "./RankBar";
import "../styles/bottomSheet.css";
import "../styles/resultsSheet.css";
import "../styles/live.css";

// Screen 1 after a live race (RoomWon · RoomLost · RoomRankUp), styled like the offline results sheet:
// the verdict and your time big, NEW BEST and accuracy, the money, the rank bar, then SHARE VIDEO and BACK TO MATCH.
// Times and money are the server's. Accuracy and RACE REPORT come from this phone's run of your own taps.
export const LiveResultBox = () => {
  const result = useLiveRoom((s) => s.result);
  const seat = useLiveRoom((s) => s.resultSeat);
  const rivalName = useLiveRoom((s) => s.rivalName);
  const stake = useLiveRoom((s) => s.resultStake);
  const best = useLiveRoom((s) => s.resultBest);
  const report = useLiveRoom((s) => s.ownReport);
  const room = useLiveRoom((s) => s.room);
  const showMatch = useLiveRoom((s) => s.showMatch);
  const clip = useClip((s) => s.status);
  const blob = useClip((s) => s.blob);
  const ext = useClip((s) => s.ext);
  const [expanded, setExpanded] = useState(false);
  const [video, setVideo] = useState<ShareOutcome | null>(null);

  // A new result starts fresh: report folded, video not shared yet.
  useEffect(() => {
    setExpanded(false);
    setVideo(null);
  }, [result]);

  if (!result || !room) return null;
  const text = liveResultText(result, seat, rivalName, stake);
  const accuracy = report?.accuracy == null ? null : Math.round(report.accuracy);
  const videoLabel =
    clip === "recording" ? "PREPARING VIDEO…" : clip === "unsupported" || clip === "none" ? "NO VIDEO HERE" : video === "saved" ? "VIDEO SAVED ✓" : "SHARE VIDEO";

  return (
    <div className="live-result">
      <div className="sheet-head">
        <span>RESULT · ROOM {room.code}</span>
        <button type="button" className="sheet-toggle" aria-expanded={expanded} onClick={() => setExpanded((e) => !e)}>
          RACE REPORT {expanded ? "⌄" : "⌃"}
        </button>
      </div>

      <div className={`result-head ${text.tone}`}>
        <strong>{text.title}</strong>
        <b>{text.time}</b>
        <small>{text.margin}</small>
      </div>

      <p className="result-line">
        {best.newBest ? <span className="new-best">NEW BEST</span> : <>BEST {best.bestS === null ? "—" : seconds(best.bestS)}</>}
        {accuracy !== null && <> · {accuracy}% SHIFT ACCURACY</>}
      </p>

      <div className={`result-money ${text.moneyTone}`}>
        <b>{text.money}</b>
        <small>{text.moneyLine}</small>
      </div>

      {/* the breakdown of your launch and shifts, folded away until RACE REPORT is tapped */}
      {expanded && <RaceReport report={report} bestS={best.bestS} newBest={best.newBest} distanceM={room.settings.finishM} />}

      <RankBar change={result.rank} />

      <div className="result-actions live-actions">
        {/* the race video, filmed on this device: ready a moment after the verdict */}
        <button
          type="button"
          className="result-pit"
          disabled={clip !== "ready" || !blob}
          onClick={() => blob && void shareClip(blob, ext, room.code).then(setVideo)}
        >
          {videoLabel}
        </button>
        <button type="button" className="result-again" onClick={showMatch}>BACK TO MATCH</button>
      </div>
    </div>
  );
};
