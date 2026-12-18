import type { RivalRow } from "@redline/shared";
import { useProfile } from "../hooks/useProfile";
import { RankBadge } from "./RankBadge";
import "../styles/tabs.css";
import "../styles/profile.css";

type RivalsListProps = {
  readonly rivals: readonly RivalRow[];
};

// TOP RIVALS: name, rank badge, ›. Tapping one opens their profile (← goes back to PROFILE).
export const RivalsList = ({ rivals }: RivalsListProps) => {
  const open = useProfile((s) => s.open);
  if (rivals.length === 0) return <p className="social-empty">Race live and your rivals show up here</p>;

  return (
    <div className="rivals">
      {rivals.map((r) => (
        <button key={r.id} type="button" className="social-row rival-row" onClick={() => void open(r.id, "profile")}>
          <b>{r.name}</b>
          <span>
            <RankBadge rank={r.rank} size={22} />
            <i>›</i>
          </span>
        </button>
      ))}
    </div>
  );
};
