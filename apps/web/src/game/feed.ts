// One line in the trackside feed: a headline with a smaller detail under it.
export type FeedItem = {
  readonly id: number; // stable React key: positions shift as new lines arrive on top
  readonly title: string;
  readonly detail: string;
};

// What callers post. The feed hands out the id, so nobody else has to track them.
export type FeedEntry = Omit<FeedItem, "id">;

export const FEED_LIMIT = 25; // V19 kept the last 25 lines

// Newest on top; past the limit, the oldest falls off the bottom.
export const pushFeed = (items: readonly FeedItem[], item: FeedItem): readonly FeedItem[] =>
  [item, ...items].slice(0, FEED_LIMIT);