// How a line is colored: good driving, bad driving, a warning, or something the rival did.
export type FeedTone = "good" | "bad" | "warn" | "rival";

// One line in the trackside feed: a headline with a smaller detail under it.
export type FeedItem = {
  readonly id: number; // stable React key: positions shift as new lines arrive on top
  readonly title: string;
  readonly detail: string;
  readonly tone?: FeedTone; // no tone = plain info line
};

// What callers post. The feed hands out the id, so nobody else has to track them.
export type FeedEntry = Omit<FeedItem, "id">;

export const FEED_LIMIT = 40; // up from V19's 25: a live race posts a dozen or more lines

// Newest on top; past the limit, the oldest falls off the bottom.
export const pushFeed = (items: readonly FeedItem[], item: FeedItem): readonly FeedItem[] =>
  [item, ...items].slice(0, FEED_LIMIT);