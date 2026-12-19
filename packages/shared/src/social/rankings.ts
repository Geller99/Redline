import { parseFeedDriver, type FeedDriver } from "./feed";

// RANKINGS: QUICKEST TODAY at one distance. Every registered driver's best live time since midnight UTC,
// quickest first, with your own row pinned. Crew drivers (P7) are included.
// GET /api/rankings/:distance → Rankings   (distance: eighth · quarter · half)

export const RANKINGS_LIMIT = 10; // the top 10, no more; your row is pinned under it if you're further down

export const RANKING_DISTANCES = [
  { key: "eighth", meters: 201.168 },
  { key: "quarter", meters: 402.336 },
  { key: "half", meters: 804.672 },
] as const;

export type RankingDistance = (typeof RANKING_DISTANCES)[number]["key"];

export type RankingRow = {
  readonly place: number; // 1 = quickest. Equal times share a place.
  readonly driver: FeedDriver;
  readonly timeS: number;
};

export type Rankings = {
  readonly distance: RankingDistance;
  readonly rows: readonly RankingRow[]; // quickest first, at most RANKINGS_LIMIT
  readonly you: RankingRow | null; // null: no live run at this distance today
};

export const rankingMeters = (key: RankingDistance): number => RANKING_DISTANCES.find((d) => d.key === key)?.meters ?? 402.336;

export const parseRankingDistance = (v: unknown): RankingDistance | null =>
  RANKING_DISTANCES.find((d) => d.key === v)?.key ?? null;

// Bests (quickest first) → rows with places. Equal times share a place: 1, 2, 2, 4.
export const placeRows = (bests: readonly { readonly driver: FeedDriver; readonly timeS: number }[]): readonly RankingRow[] =>
  bests.map((b) => ({ place: 1 + bests.findIndex((other) => other.timeS === b.timeS), driver: b.driver, timeS: b.timeS }));

// Your row is pinned only when it isn't already on screen in the list.
export const pinnedRow = (rankings: Rankings, youId: string): RankingRow | null =>
  rankings.you && !rankings.rows.some((r) => r.driver.id === youId) ? rankings.you : null;

// ── Checking what crosses the boundary ──

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

const parseRow = (v: unknown): RankingRow | null => {
  if (!isRecord(v) || typeof v.place !== "number" || !Number.isInteger(v.place) || v.place < 1) return null;
  if (typeof v.timeS !== "number" || !Number.isFinite(v.timeS) || v.timeS <= 0) return null;
  const driver = parseFeedDriver(v.driver);
  return driver ? { place: v.place, driver, timeS: v.timeS } : null;
};

export const parseRankings = (body: unknown): Rankings | null => {
  if (!isRecord(body) || !Array.isArray(body.rows)) return null;
  const distance = parseRankingDistance(body.distance);
  const rows = body.rows.map(parseRow);
  const you = body.you === null ? null : parseRow(body.you);
  if (!distance || !rows.every((r): r is RankingRow => r !== null) || (body.you !== null && !you)) return null;
  return { distance, rows, you };
};
