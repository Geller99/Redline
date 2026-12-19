import { RANKING_DISTANCES, pinnedRow, type RankingDistance, type RankingRow, RANK_COLORS } from "@redline/shared";
import { slipTime } from "../game/socialText";
import { useAccount } from "../hooks/useAccount";
import { useProfile } from "../hooks/useProfile";
import { useRankings, useRankingsPolling } from "../hooks/useRankings";
import { CrewTag } from "./CrewTag";
import "../styles/tabs.css";
import "../styles/rankings.css";

const DISTANCE_LABELS: Record<RankingDistance, string> = { eighth: "⅛ MILE", quarter: "¼ MILE", half: "½ MILE" };

// RANKINGS (TabRankings): QUICKEST TODAY with a red ● LIVE tag, ⅛ · ¼ · ½ MILE, everyone's best time today.
// Your row is pinned under the list when you're further down. Tapping a name opens their profile.
export const RankingsTab = () => {
  useRankingsPolling();
  const distance = useRankings((s) => s.distance);
  const rankings = useRankings((s) => s.rankings);
  const failed = useRankings((s) => s.failed);
  const setDistance = useRankings((s) => s.setDistance);
  const myId = useAccount((s) => s.me?.id ?? "");
  const open = useProfile((s) => s.open);

  // One row: place, name (or "You"), time. A deleted driver's row doesn't open anything.
  const row = (r: RankingRow, pinned: boolean) => {
    const mine = r.driver.id === myId;
    const id = r.driver.id;
    return (
      <button
        key={pinned ? "pinned" : `${r.place}-${id ?? r.driver.name}`}
        type="button"
        className={mine ? "rank-row me" : "rank-row"}
        disabled={id === null}
        onClick={() => id && void open(id, "rankings")}
      >
        <b className="rank-place">{r.place}</b>
        <span className="rank-name">
          {/* the name in its driver's rank colour (bronze, silver, gold, purple, red), then a crew driver's emblem */}
          <span className="rank-who" style={r.driver.rank ? { color: RANK_COLORS[r.driver.rank] } : undefined}>
            {mine ? "You" : r.driver.name}
          </span>
          {r.driver.crew && <CrewTag crew={r.driver.crew} />}
        </span>
        <b className="rank-time">{slipTime(r.timeS)}</b>
      </button>
    );
  };

  const pinned = rankings ? pinnedRow(rankings, myId) : null;

  return (
    <>
      <div className="sheet-head tight">
        <span>QUICKEST TODAY</span>
        <small className="rank-live">● LIVE</small>
      </div>
      <nav className="drawer-tabs three" role="tablist">
        {RANKING_DISTANCES.map((d) => (
          <button key={d.key} type="button" role="tab" aria-selected={distance === d.key} className={distance === d.key ? "on" : undefined} onClick={() => setDistance(d.key)}>
            {DISTANCE_LABELS[d.key]}
          </button>
        ))}
      </nav>
      {/* Empty stays empty: no filler lines. Only a failed load says so. */}
      {!rankings && failed && <p className="social-empty">Couldn't load the rankings. Retrying…</p>}
      {rankings && rankings.rows.length > 0 && <div className="rank-list tab-list">{rankings.rows.map((r) => row(r, false))}</div>}
      {pinned && row(pinned, true)}
    </>
  );
};
