import type { RaceConfig } from "../game/races";
import { CarSelect } from "./pickers/CarSelect";
import { DifficultySelect } from "./pickers/DifficultySelect";
import { DistanceSelect } from "./pickers/DistanceSelect";

type RacePanelProps = {
  readonly config: RaceConfig;
  readonly onChange: (next: RaceConfig) => void;
  readonly locked: boolean; // no changes mid-race or mid-series
};

// Desktop: the three race pickers stacked, label above each, like V19.
export const RacePanel = ({ config, onChange, locked }: RacePanelProps) => (
  <div className="setup">
    <label>
      DISTANCE
      <DistanceSelect config={config} onChange={onChange} disabled={locked} />
    </label>
    <label>
      YOUR CAR / ENGINE
      <CarSelect config={config} onChange={onChange} disabled={locked} />
    </label>
    <label>
      DIFFICULTY
      <DifficultySelect config={config} onChange={onChange} disabled={locked} />
    </label>
  </div>
);