import { selectInRoom, useLiveRoom } from "../hooks/useLiveRoom";
import { useLiveMode } from "../hooks/useLiveMode";
import "../styles/liveToggle.css";

type LiveToggleProps = {
  readonly disabled: boolean; // an offline race or series is running
};

// GO LIVE / LIVE / LIVE · 48217. LIVE swaps practice and series for racing friends.
// In a room it shows the code, and tapping it asks to leave (the only way out of LIVE from there).
export const LiveToggle = ({ disabled }: LiveToggleProps) => {
  const live = useLiveMode((s) => s.live);
  const setLive = useLiveMode((s) => s.setLive);
  const askLeave = useLiveMode((s) => s.askLeave);
  const code = useLiveRoom((s) => s.room?.code ?? null);
  const entering = useLiveRoom(selectInRoom) && code === null; // connecting: nothing to leave yet
  const loadWallet = useLiveRoom((s) => s.loadWallet);

  const onClick = () => {
    if (code) return askLeave();
    setLive(!live);
    if (!live) void loadWallet(); // switching on: fetch the live wallet
  };

  return (
    <button
      type="button"
      className={live ? "live-toggle on" : "live-toggle"}
      disabled={(disabled && !code) || entering}
      aria-pressed={live}
      onClick={onClick}
    >
      <i />
      {!live ? "GO LIVE" : code ? `LIVE · ${code}` : "LIVE"}
    </button>
  );
};