import { useState } from "react";
import type { Condition, Part, Service, Wear } from "@redline/shared";
import type { Bank } from "../game/bank/bank";
import { carById } from "../game/races";
import { GarageCard } from "./GarageCard";
import { RepairDialog } from "./RepairDialog";

type GarageProps = {
  readonly bank: Bank;
  readonly carId: string;
  readonly condition: Condition;
  readonly lastWear: Wear | null;
  readonly busy: boolean; // mid-race: no repairs
};

// The condition card plus the shop. Which menu is open is the garage's business, not the app's.
export const Garage = ({ bank, carId, condition, lastWear, busy }: GarageProps) => {
  const [repairing, setRepairing] = useState<Part | null>(null);

  const buy = async (service: Service) => {
    await bank.repair(carId, service);
    setRepairing(null);
  };

  return (
    <>
      <GarageCard condition={condition} lastWear={lastWear} busy={busy} onRepair={setRepairing} />
      <RepairDialog
        part={repairing}
        carName={carById(carId).displayName}
        condition={condition}
        credits={bank.credits}
        onConfirm={buy}
        onClose={() => setRepairing(null)}
      />
    </>
  );
};