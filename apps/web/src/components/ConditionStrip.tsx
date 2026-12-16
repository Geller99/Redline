import type { Condition, Part } from "@redline/shared";
import { healthBand } from "../game/condition";
import { TEMP_LABELS, tempLevel } from "../game/engineTemp";
import { MiniTile } from "./MiniTile";
import "../styles/conditionStrip.css";

type ConditionStripProps = {
  readonly condition: Condition;
  readonly heat: number | null; // where the last race left the engine; null before the first
  readonly busy: boolean; // no repairs mid-race
  readonly onRepair: (part: Part) => void;
};

// Phone version of the garage: ENGINE and TIRES (tap to repair), plus the engine temp.
export const ConditionStrip = ({ condition, heat, busy, onRepair }: ConditionStripProps) => {
  const { engineHealth, tireHealth } = condition;
  const temp = heat ?? 0;
  return (
    <div className="condition-strip">
      <MiniTile
        label="ENGINE"
        value={`${Math.floor(engineHealth)}%`}
        fill={engineHealth}
        tone={healthBand(engineHealth)}
        disabled={busy || engineHealth >= 100}
        onClick={() => onRepair("engine")}
      />
      <MiniTile
        label="TIRES"
        value={`${Math.floor(tireHealth)}%`}
        fill={tireHealth}
        tone={healthBand(tireHealth)}
        disabled={busy || tireHealth >= 100}
        onClick={() => onRepair("tires")}
      />
      <MiniTile label="TEMP" value={TEMP_LABELS[tempLevel(temp)]} fill={temp} tone={tempLevel(temp)} />
    </div>
  );
};