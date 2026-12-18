import type { Tier } from "@redline/shared";
import { TIER_NAMES } from "../game/liveText";

const TIERS: readonly Tier[] = ["street", "sport", "elite"];

type TierBarProps = {
  readonly tier: Tier; // the one lit up
  readonly editable: boolean; // the host in the pit lane, car not locked yet; everyone else just sees it
  readonly hostOnly: boolean; // the guest's bar: a HOST tag says who sets the tier
  readonly onPick: (tier: Tier) => void;
};

// STREET | SPORT | ELITE above the car picker. For the host it only filters the car list:
// the room moves to a tier when the host picks a car from it.
export const TierBar = ({ tier, editable, hostOnly, onPick }: TierBarProps) => (
  <div className={editable ? "tier-bar" : "tier-bar locked"}>
    <div className="tier-seg">
      {TIERS.map((t) => (
        <button key={t} type="button" className={t === tier ? "on" : ""} disabled={!editable} onClick={() => onPick(t)}>
          {TIER_NAMES[t].toUpperCase()}
        </button>
      ))}
    </div>
    {hostOnly && <em>HOST</em>}
  </div>
);