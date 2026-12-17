import { useState } from "react";
import type { Bank } from "../game/bank/bank";
import { stakesSummary, startLabel } from "../game/pitText";
import { blockerFor } from "../game/raceLine";
import { carById } from "../game/races";
import type { RaceSession } from "../hooks/useRaceSession";
import { useRepairShop } from "../hooks/useRepairShop";
import { BottomSheet } from "./BottomSheet";
import { ConditionStrip } from "./ConditionStrip";
import { RepairDialog } from "./RepairDialog";
import { CarSelect } from "./pickers/CarSelect";
import { DifficultySelect } from "./pickers/DifficultySelect";
import { DistanceSelect } from "./pickers/DistanceSelect";
import { EntrySelect } from "./pickers/EntrySelect";
import { FormatSelect } from "./pickers/FormatSelect";
import "../styles/pitSheet.css";

type PitSheetProps = {
  readonly session: RaceSession;
  readonly bank: Bank;
};

// Phone, before a race: pick a car, check its condition, see the stakes, start. SETTINGS opens the rest.
export const PitSheet = ({ session, bank }: PitSheetProps) => {
  const [expanded, setExpanded] = useState(false);
  const shop = useRepairShop(bank, session.config.carId);
  const { config, changeConfig, locked, daily, running } = session;
  const picker = { config, onChange: changeConfig, disabled: locked };
  const blocker = blockerFor({
    config,
    condition: session.condition,
    credits: bank.credits,
    running,
    phase: session.phase,
    daily: daily !== null,
  });

  return (
    <BottomSheet title="RACE CLUB" toggleLabel="SETTINGS" expanded={expanded} onToggle={() => setExpanded((e) => !e)}>
      {daily ? (
        <p className="pit-daily">
          {carById(daily.carId).displayName} <span>vs</span> {carById(daily.rivalCarId).displayName}
        </p>
      ) : (
        <div className="pit-car">
          <CarSelect {...picker} />
        </div>
      )}

      {expanded && (
        <div className="pit-settings">
          <label>DISTANCE <DistanceSelect {...picker} /></label>
          <label>DIFFICULTY <DifficultySelect {...picker} /></label>
          <label>FORMAT <FormatSelect {...picker} /></label>
          <label>ENTRY <EntrySelect {...picker} /></label>
        </div>
      )}

      {!daily && (
        <ConditionStrip condition={session.condition} heat={session.heat} busy={false} onRepair={shop.open} />
      )}

      <p className={blocker ? "pit-stakes blocked" : "pit-stakes"}>
        {/* session.offer: the estimated payout from your form, shown as "~300" */}
        {blocker ?? stakesSummary(config, running, daily !== null, session.offer)}
      </p>
      <button type="button" className="pit-start" disabled={blocker !== null} onClick={session.start}>
        {startLabel(running, daily !== null)}
      </button>

      <RepairDialog
        part={shop.part}
        carName={carById(config.carId).displayName}
        condition={session.condition}
        credits={bank.credits}
        onConfirm={shop.buy}
        onClose={shop.close}
      />
    </BottomSheet>
  );
};