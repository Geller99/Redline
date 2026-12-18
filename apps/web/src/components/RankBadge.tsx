import { RANK_COLORS, type Rank } from "@redline/shared";

type RankBadgeProps = {
  readonly rank: Rank;
  readonly size?: number; // px; 26 on the result screen
};

// The rank badge: a steering wheel in the rank's colour (bronze, silver, gold, purple, red), with a soft glow.
export const RankBadge = ({ rank, size = 26 }: RankBadgeProps) => {
  const color = RANK_COLORS[rank];
  return (
    <svg className="rank-badge" width={size} height={size} viewBox="0 0 24 24" aria-label={rank} style={{ filter: `drop-shadow(0 0 4px ${color}66)` }}>
      <circle cx="12" cy="12" r="11" fill="#0b111b" stroke={color} strokeWidth="1.5" />
      <circle cx="12" cy="12" r="7.2" fill="none" stroke={color} strokeWidth="2" />
      <circle cx="12" cy="12" r="2.2" fill={color} />
      {/* the three spokes */}
      <path d="M4.9 11h4.9M14.2 11h4.9M12 14.2v4.9" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
};
