import type { Condition, Wear } from "@redline/shared";
import type { Bank } from "../game/bank/bank";
import { carById } from "../game/races";
import { useRepairShop } from "../hooks/useRepairShop";
import { GarageCard } from "./GarageCard";
import { RepairDialog } from "./RepairDialog";

type GarageProps = {
  readonly bank: Bank;
  readonly carId: string;
  readonly condition: Condition;
  readonly lastWear: Wear | null;
  readonly heat: number | null;
  readonly busy: boolean; // mid-race: no repairs
};

// Desktop: the condition card plus the shop.
export const Garage = ({ bank, carId, condition, lastWear, heat, busy }: GarageProps) => {
  const shop = useRepairShop(bank, carId);

  return (
    <>
      <GarageCard condition={condition} lastWear={lastWear} heat={heat} busy={busy} onRepair={shop.open} />
      <RepairDialog
        part={shop.part}
        carName={carById(carId).displayName}
        condition={condition}
        credits={bank.credits}
        onConfirm={shop.buy}
        onClose={shop.close}
      />
    </>
  );
};