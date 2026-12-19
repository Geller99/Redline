import { canDrive, roster, type Tier } from "@redline/shared";
import { TIER_LABELS } from "../../game/races";
import { useAccount } from "../../hooks/useAccount";
import { pick, type PickerProps } from "./pick";

const TIERS: readonly Tier[] = ["street", "sport", "elite", "kami"];

// Cars grouped by tier, A to Z inside each group. Built once: the roster never changes.
const CARS_BY_TIER = TIERS.map((tier) => ({
  tier,
  cars: roster.filter((c) => c.tier === tier).sort((a, b) => a.displayName.localeCompare(b.displayName)),
}));

// Kami cars show only once they're yours (your best rank ever opens them); the rest of the list is open to all.
export const CarSelect = ({ config, onChange, disabled }: PickerProps) => {
  const peak = useAccount((s) => s.me?.peak ?? "ROOKIE");
  const groups = CARS_BY_TIER.map(({ tier, cars }) => ({ tier, cars: cars.filter((c) => canDrive(c, peak)) })).filter((g) => g.cars.length > 0);
  return (
    <select
      value={config.carId}
      disabled={disabled}
      onChange={(e) => pick(e, { ...config, carId: e.currentTarget.value }, onChange)}
    >
      {groups.map(({ tier, cars }) => (
        <optgroup key={tier} label={TIER_LABELS[tier]}>
          {cars.map((car) => (
            <option key={car.id} value={car.id}>{car.displayName} · {car.engineName}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
};
