import type { ReactNode } from "react";
import type { Condition, Part, Wear } from "@redline/shared";
import { healthBand } from "../game/condition";
import "../styles/card.css";
import "../styles/garage.css";
import { EngineTemp } from "./EngineTemp";

type GarageCardProps = {
  readonly condition: Condition;
  readonly lastWear: Wear | null; // what the last race cost this car
  readonly heat: number | null; // engine temp where the last race ended
  readonly busy: boolean; // mid-race: no repairs
  readonly onRepair: (part: Part) => void; // opens the quote
};

const stateLabel = (worst: number): string =>
  worst >= 75 ? "HEALTHY" : worst >= 50 ? "WORN" : worst > 0 ? "CRITICAL" : "OUT OF SERVICE";

// What the damage does to the car, in V19's words.
const effectNote = (condition: Condition): string => {
  if (Math.min(condition.engineHealth, condition.tireHealth) <= 0) return "Service required";
  if (condition.tireHealth < 75) return "Reduced grip · higher wheelspin risk";
  if (condition.engineHealth < 75) return "Reduced engine power";
  return "";
};

const WrenchIcon = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path
      d="M30 5a12 12 0 0 0-14 15L5 31a6 6 0 0 0 9 9l12-12A12 12 0 0 0 42 14l-9 9-8-8z"
      fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"
    />
    <circle cx="10" cy="35" r="2" fill="currentColor" />
  </svg>
);

const TireIcon = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" strokeWidth="6" strokeDasharray="8 2" />
    <circle cx="24" cy="24" r="12" fill="none" stroke="currentColor" strokeWidth="2" />
    <circle cx="24" cy="24" r="4" fill="currentColor" />
    <path d="M24 12v8m12 4h-8m-4 12v-8M12 24h8" stroke="currentColor" strokeWidth="2.5" />
  </svg>
);

type TileProps = {
  readonly label: string;
  readonly health: number;
  readonly icon: ReactNode;
  readonly disabled: boolean;
  readonly onClick: () => void;
};

// A tile that fills from the bottom like a gauge. Tap it to get a repair quote.
const Tile = ({ label, health, icon, disabled, onClick }: TileProps) => (
  <button type="button" className={`condition ${healthBand(health)}`} disabled={disabled} onClick={onClick}>
    <i style={{ height: `${health}%` }} />
    <span className="condition-body">
      {icon}
      <strong>{Math.floor(health)}%</strong>
      <small>{label}</small>
    </span>
  </button>
);

const NO_WEAR: Wear = { engine: 0, tires: 0 };

export const GarageCard = ({ condition, lastWear, heat, busy, onRepair }: GarageCardProps) => {
  const wear = lastWear ?? NO_WEAR;
  const worst = Math.min(condition.engineHealth, condition.tireHealth);
  const tile = (part: Part) => ({
    disabled: busy || (part === "engine" ? condition.engineHealth : condition.tireHealth) >= 100,
    onClick: () => onRepair(part),
  });

  return (
    <section className="card">
      <div className="card-head">
        <span>GARAGE / CONDITION</span>
        <span className="tag">{stateLabel(worst)}</span>
      </div>
      <div className="condition-grid">
        <Tile label="ENGINE" health={condition.engineHealth} icon={<WrenchIcon />} {...tile("engine")} />
        <Tile label="TIRES" health={condition.tireHealth} icon={<TireIcon />} {...tile("tires")} />
      </div>
      <EngineTemp heat={heat} />
      <p className="minor wear-line">
        Race wear · Engine −{wear.engine.toFixed(1)}% / Tires −{wear.tires.toFixed(1)}%
      </p>
      {effectNote(condition) && <p className="minor warn">{effectNote(condition)}</p>}
    </section>
  );
};