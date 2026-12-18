import type { CSSProperties } from "react";
import { RANK_COLORS, rankMove, type RankChange } from "@redline/shared";
import { RankBadge } from "./RankBadge";
import "../styles/rank.css";

type RankBarProps = {
  readonly change: RankChange;
};

const pct = (bar: number): string => `${Math.round(bar * 100)}%`;

// The rank bar under a live result: no text, no border. Your badge, then a glowing bar that slides
// from where it was to where it is now. A rank-up shows old badge → new badge, and the new bar fills from empty.
export const RankBar = ({ change }: RankBarProps) => {
  const { before, after } = change;
  const move = rankMove(before.rank, after.rank);
  const color = RANK_COLORS[after.rank];
  // Up: the new rank's bar starts empty. Down: it starts full and drains. Same rank: from the old spot.
  const from = move === "up" ? 0 : move === "down" ? 1 : before.bar;
  // CSS variables feed the slide animation in rank.css (a custom property needs a cast in TS).
  const style = { "--from": pct(from), "--to": pct(after.bar), background: color, boxShadow: `0 0 12px ${color}aa` } as CSSProperties;

  return (
    <div className="rk">
      {move === "up" ? (
        <span className="rk-up">
          <RankBadge rank={before.rank} size={18} />
          <span className="rk-arrow">→</span>
          <RankBadge rank={after.rank} size={30} />
        </span>
      ) : (
        <RankBadge rank={after.rank} />
      )}
      <div className="rk-track">
        <i style={style} />
      </div>
    </div>
  );
};
