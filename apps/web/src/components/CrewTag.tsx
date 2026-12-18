import "../styles/feed.css";

type CrewTagProps = {
  readonly crew: string; // "NIGHTSHIFT"
};

// The mysterious ⬢ crew tag after a house driver's name (P7 fills these in). No "AI" label, ever.
export const CrewTag = ({ crew }: CrewTagProps) => <em className="crew-tag">⬢ {crew}</em>;
