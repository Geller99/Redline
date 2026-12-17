import type { FeedItem } from "../game/feed";
import { useLiveMode } from "../hooks/useLiveMode";
import { useTrackside } from "../hooks/useTrackside";
import "../styles/trackside.css";

// The tone adds a colored edge: good / bad / warn / rival. No tone = plain line.
const itemClass = (item: FeedItem): string => (item.tone ? `feed-item ${item.tone}` : "feed-item");

// Left panel, under the matchups: what's happened at the track, newest first.
// New lines slide in (see trackside.css); during a race it fills up live from the race loop.
export const TracksideFeed = () => {
  const items = useTrackside((s) => s.items); // re-renders only when the list changes
  const live = useLiveMode((s) => s.live);

  return (
    <section className="trackside">
      <div className="trackside-head">
        <span>TRACKSIDE</span>
        <span className="tag">{live ? "LIVE" : "OFFLINE"}</span>
      </div>
      {/* aria-live: screen readers announce new lines as they arrive */}
      <div className="feed" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className={itemClass(item)}>
            <b>{item.title}</b>
            <small>{item.detail}</small>
          </div>
        ))}
      </div>
    </section>
  );
};