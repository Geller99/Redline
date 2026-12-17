import { roster, type Tier } from "@redline/shared";

type TierCarSelectProps = {
  readonly tier: Tier;
  readonly carId: string;
  readonly disabled: boolean;
  readonly onPick: (carId: string) => void;
};

// Cars of one tier only, A to Z: what you can race in this room.
export const TierCarSelect = ({ tier, carId, disabled, onPick }: TierCarSelectProps) => (
  <select
    value={carId}
    disabled={disabled}
    onChange={(e) => {
      e.currentTarget.blur(); // Space shifts, it doesn't reopen the dropdown
      onPick(e.currentTarget.value);
    }}
  >
    {roster
      .filter((c) => c.tier === tier)
      .sort((a, b) => a.displayName.localeCompare(b.displayName))
      .map((car) => (
        <option key={car.id} value={car.id}>{car.displayName} · {car.engineName}</option>
      ))}
  </select>
);