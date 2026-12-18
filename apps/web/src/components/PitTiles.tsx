import { quotes, type Condition, type Part, type Quote, type Service } from "@redline/shared";
import { healthBand } from "../game/condition";
import { MiniTile } from "./MiniTile";

type PitTilesProps = {
  readonly condition: Condition;
  readonly credits: number;
  readonly disabled: boolean;
  readonly onRepair: (service: Service) => void;
};

// The job one tap buys: the shop's first job you can afford (rebuild before patch, new tires before used).
const jobFor = (credits: number, condition: Condition, part: Part): Quote | null =>
  quotes(credits, condition, part).find((q) => q.cost <= credits) ?? null;

// Live pit lane: ENGINE and TIRES with their price on the tile. One tap, fixed. No menu.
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