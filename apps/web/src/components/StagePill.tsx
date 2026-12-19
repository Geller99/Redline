import "../styles/best.css";

type StagePillProps = {
  readonly text: string | null;
};

// The red pill at the top of the track: "BEAT MY BEST · HAVOC 6.412" or "▶ REPLAY · VIPER VS GHOST".
// Taps go through it to the track.
export const StagePill = ({ text }: StagePillProps) => (text ? <div className="stage-pill">{text}</div> : null);
