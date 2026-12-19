import { canDrive, roster, type Tier } from "@redline/shared";
import { useAccount } from "../hooks/useAccount";
import { TIER_NAMES } from "../game/liveText";

const TIERS: readonly Tier[] = ["street", "sport", "elite"];

type TierBarProps = {
  readonly tier: Tier; // the one lit up
  readonly editable: boolean; // the host in the pit lane, car not locked yet; everyone else just sees it
  readonly hostOnly: boolean; // the guest's bar: a HOST tag says who sets the tier
  readonly onPick: (tier: Tier) => void;
};

// STREET | SPORT | ELITE above the car picker, and KAMI once your best rank has opened a Kami car (or the
// room is already in Kami). For the host it only filters the car list: the room moves to a tier when the
// host picks a car from it.
export const TierBar = ({ tier, editable, hostOnly, onPick }: TierBarProps) => {
  const peak = useAccount((s) => s.me?.peak ?? "ROOKIE");
  const kamiOpen = tier === "kami" || roster.some((c) => c.tier === "kami" && canDrive(c, peak));
  const tiers: readonly Tier[] = kamiOpen ? [...TIERS, "kami"] : TIERS;
  return (
  <div className={editable ? "tier-bar" : "tier-bar locked"}>
    <div className="tier-seg">
      {tiers.map((t) => (
        <button key={t} type="button" className={t === tier ? "on" : ""} disabled={!editable} onClick={() => onPick(t)}>
          {TIER_NAMES[t].toUpperCase()}
        </button>
      ))}
    </div>
    {hostOnly && <em>HOST</em>}
  </div>
  );
};