import "../styles/liveToggle.css";

// OFFLINE / LIVE switch. Live races need the server (v2), so for now it only shows OFFLINE.
export const LiveToggle = () => (
  <button type="button" className="live-toggle" disabled aria-label="Go live, coming soon" title="Live races are coming soon">
    <i />
    OFFLINE
  </button>
);