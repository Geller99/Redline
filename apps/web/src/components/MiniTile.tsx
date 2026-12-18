import type { HealthBand } from "../game/condition";
import type { TempLevel } from "../game/engineTemp";

type MiniTileProps = {
  readonly label: string; // "ENGINE"
  readonly value: string; // "86%" or "COOL"
  readonly fill: number; // 0–100, how full the bar is
  readonly tone: HealthBand | TempLevel; // picks the color
  readonly note?: string; // a small line under the bar: the live pit lane's price ("FIX · 30 CR")
  readonly onClick?: () => void; // tappable tiles open the repair shop (or, live, buy the repair)
  readonly disabled?: boolean;
};

// A small stat tile for the phone sheet: label, big value, thin bar underneath.
export const MiniTile = ({ label, value, fill, tone, note, onClick, disabled = false }: MiniTileProps) => {
  const body = (
    <>
      <small>{label}</small>
      <b>{value}</b>
      <span className="mini-track">
        <i style={{ width: `${fill}%` }} />
      </span>
      {note && <em>{note}</em>}
    </>
  );
  return onClick ? (
    <button type="button" className={`mini-tile ${tone}`} disabled={disabled} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={`mini-tile ${tone}`}>{body}</div>
  );
};