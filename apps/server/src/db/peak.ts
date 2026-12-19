import { higherRank, parseRank, rankStanding, type Rank, type RankRace } from "@redline/shared";
import { loadRankRaces } from "./races";

// A driver's best rank ever (users.peak_rank): the higher of what's saved and their rank right now,
// saved again when it went up. Kami cars open with it, so it only ever goes up.
export const touchPeak = async (db: D1Database, userId: string, rankRaces?: readonly RankRace[]): Promise<Rank> => {
  const [races, row] = await Promise.all([
    rankRaces ?? loadRankRaces(db, userId),
    db.prepare("SELECT peak_rank FROM users WHERE id = ?1").bind(userId).first<{ peak_rank: string | null }>(),
  ]);
  const saved = parseRank(row?.peak_rank) ?? "ROOKIE";
  const peak = higherRank(saved, rankStanding(races).rank);
  if (peak !== saved) await db.prepare("UPDATE users SET peak_rank = ?1 WHERE id = ?2").bind(peak, userId).run();
  return peak;
};
