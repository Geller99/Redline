import type { RivalRow } from "@redline/shared";
import { CrewTag } from "./CrewTag";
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
  if (rivals.length === 0) return null; // empty stays empty

  return (
    <div className="rivals">
      {rivals.map((r) => (
        <button key={r.id} type="button" className="social-row rival-row" onClick={() => void open(r.id, "profile")}>
          <b>{r.name}{r.crew && <CrewTag crew={r.crew} />}</b>
          <span>
            <RankBadge rank={r.rank} size={22} />
            <i>›</i>
          </span>
        </button>
      ))}
    </div>
  );
};
