import { RANK_COLORS, followersLabel, nameFontPx, type Profile } from "@redline/shared";
import { CrewTag } from "./CrewTag";
import { statsText } from "../game/socialText";
import { RankBadge } from "./RankBadge";
import "../styles/profile.css";

type ProfileCardProps = {
  readonly profile: Profile;
};

// The time-slip card: name left, rank block right (a fixed 140px, so the badge starts on the same line
// on every card), then BEST ¼ · WIN · RACES · STREAK. The follower count is just a number.
export const ProfileCard = ({ profile }: ProfileCardProps) => {
  const { rank } = profile.rank;
  const stats = statsText(profile.stats);

  return (
    <div className="slip">
      <div className="slip-top">
        {/* long names shrink: 22px up to 5 letters, 2px less per extra letter */}
        {/* the name, then a crew driver's emblem, kept small so it doesn't crowd the card */}
        <span className="slip-who">
          <b className="slip-name" style={{ fontSize: nameFontPx(profile.name) }}>{profile.name}</b>
          {profile.crew && <CrewTag crew={profile.crew} height={14} />}
        </span>
        <span className="slip-rank" style={{ color: RANK_COLORS[rank] }}>
          <RankBadge rank={rank} size={22} />
          {rank}
          {/* right after the rank: one group, flush right */}
          <span className="slip-followers" title="Followers">· {followersLabel(profile.followers)}</span>
        </span>
      </div>
      <div className="slip-rule" />
      <div className="slip-stats">
        <div><small>BEST ¼</small><b>{stats.best}</b></div>
        <div><small>WIN</small><b>{stats.win}</b></div>
        <div><small>RACES</small><b>{stats.races}</b></div>
        <div><small>STREAK</small><b className={stats.streakTone}>{stats.streak}</b></div>
      </div>
    </div>
  );
};
