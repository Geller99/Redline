import { roster, type Tier } from "@redline/shared";
import { TIER_LABELS } from "../../game/races";
import { pick, type PickerProps } from "./pick";

const TIERS: readonly Tier[] = ["street", "sport", "elite"];

// Cars grouped by tier, A to Z inside each group. Built once: the roster never changes.
const CARS_BY_TIER = TIERS.map((tier) => ({
  tier,
  cars: roster.filter((c) => c.tier === tier).sort((a, b) => a.displayName.localeCompare(b.displayName)),
}));

export const CarSelect = ({ config, onChange, disabled }: PickerProps) => (
  <select
    value={config.carId}
    disabled={disabled}
    onChange={(e) => pick(e, { ...config, carId: e.currentTarget.value }, onChange)}
  >
    {CARS_BY_TIER.map(({ tier, cars }) => (
      <optgroup key={tier} label={TIER_LABELS[tier]}>
        {cars.map((car) => (
          <option key={car.id} value={car.id}>{car.displayName} · {car.engineName}</option>
        ))}
      </optgroup>
    ))}
  </select>
);