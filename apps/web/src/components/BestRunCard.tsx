import { RANK_COLORS, type BestRun } from "@redline/shared";
import { runCardLine } from "../game/bestText";
import { slipTime } from "../game/socialText";
import { RankBadge } from "./RankBadge";
import "../styles/best.css";

type BestRunCardProps = {
  readonly best: BestRun;
  readonly yours: boolean; // your own link: "YOUR BEST ¼" and when you set it, no rank name
};

// The run to beat: whose, which car, and the time big on the right (BestShare, BestEntry).
export const BestRunCard = ({ best, yours }: BestRunCardProps) => (
  <div className="bm-run">
    <span>
      <b>
        {yours ? "YOUR BEST ¼" : best.ownerName.toUpperCase()}
        <i className="bm-rank" style={{ color: RANK_COLORS[best.rank] }}>
          <RankBadge rank={best.rank} size={16} />
          {!yours && best.rank}
        </i>
      </b>
      <small>{runCardLine(best, yours)}</small>
    </span>
    <strong>{slipTime(best.timeS)}</strong>
  </div>
);
