import { useTrackside } from "../hooks/useTrackside";
import "../styles/trackside.css";

// Left panel, under the matchups: what's happened at the track, newest first.
export const TracksideFeed = () => {
  const items = useTrackside((s) => s.items); // re-renders only when the list changes

  return (
    <section className="trackside">
      <div className="trackside-head">
        <span>TRACKSIDE</span>
        <span className="tag">OFFLINE</span>
      </div>
      {/* aria-live: screen readers announce new lines as they arrive */}
      <div className="feed" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className="feed-item">
            <b>{item.title}</b>
            <small>{item.detail}</small>
          </div>
        ))}
      </div>
    </section>
  );
};