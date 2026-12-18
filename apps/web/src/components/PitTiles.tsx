import { jobFor, type Condition, type Part, type Service } from "@redline/shared";
import { healthBand } from "../game/condition";
import { MiniTile } from "./MiniTile";
// The tiles bring their own styles: they show in the pit lane and in the car check.
import "../styles/conditionStrip.css";
import "../styles/livePit.css";

type PitTilesProps = {
  readonly condition: Condition;
  readonly credits: number;
  readonly disabled: boolean;
  readonly onRepair: (service: Service) => void;
};

// Live pit lane and the car check: ENGINE and TIRES with their price on the tile. One tap, fixed. No menu.
export const PitTiles = ({ condition, credits, disabled, onRepair }: PitTilesProps) => {
  const tile = (part: Part, label: string, health: number) => {
    const job = jobFor(credits, condition, part);
    return (
      <MiniTile
        label={label}
        value={`${Math.floor(health)}%`}
        fill={health}
        tone={healthBand(health)}
        note={job ? `FIX · ${job.cost} CR` : undefined}
        disabled={disabled || !job}
        onClick={() => job && onRepair(job.service)}
      />
    );
  };
  return (
    <div className="pit-tiles">
      {tile("engine", "ENGINE", condition.engineHealth)}
      {tile("tires", "TIRES", condition.tireHealth)}
    </div>
  );
};