import type { ChangeEvent } from "react";
import { roster, type Difficulty, type Tier } from "@redline/shared";
import { DIFFICULTY_OPTIONS, DISTANCES, TIER_LABELS, type RaceConfig } from "../game/races";

const TIERS: readonly Tier[] = ["street", "sport", "elite"];

// Cars grouped by tier, A to Z inside each group. Built once: the roster never changes.
const CARS_BY_TIER = TIERS.map((tier) => ({
  tier,
  cars: roster.filter((c) => c.tier === tier).sort((a, b) => a.displayName.localeCompare(b.displayName)),
}));

type RacePanelProps = {
  readonly config: RaceConfig;
  readonly onChange: (next: RaceConfig) => void;
  readonly locked: boolean; // no changes mid-race or mid-series
};

export const RacePanel = ({ config, onChange, locked }: RacePanelProps) => {
  // Hand focus back to the page so Space shifts instead of reopening the dropdown.
  const pick = (event: ChangeEvent<HTMLSelectElement>, next: RaceConfig) => {
    event.currentTarget.blur();
    onChange(next);
  };

  return (
    <div className="setup">
      <label>
        DISTANCE
        <select
          value={config.distanceM}
          disabled={locked}
          onChange={(e) => pick(e, { ...config, distanceM: Number(e.currentTarget.value) })}
        >
          {DISTANCES.map((d) => (
            <option key={d.meters} value={d.meters}>{d.label}</option>
          ))}
        </select>
      </label>

      <label>
        YOUR CAR / ENGINE
        <select
          value={config.carId}
          disabled={locked}
          onChange={(e) => pick(e, { ...config, carId: e.currentTarget.value })}
        >
          {CARS_BY_TIER.map(({ tier, cars }) => (
            <optgroup key={tier} label={TIER_LABELS[tier]}>
              {cars.map((car) => (
                <option key={car.id} value={car.id}>{car.displayName} · {car.engineName}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      <label>
        DIFFICULTY
        <select
          value={config.difficulty}
          disabled={locked}
          onChange={(e) => pick(e, { ...config, difficulty: e.currentTarget.value as Difficulty })}
        >
          {DIFFICULTY_OPTIONS.map((d) => (
            <option key={d.value} value={d.value}>{d.label}</option>
          ))}
        </select>
      </label>
    </div>
  );
};