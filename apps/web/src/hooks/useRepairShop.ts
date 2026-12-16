import { useState } from "react";
import type { Part, Service } from "@redline/shared";
import type { Bank } from "../game/bank/bank";

// Which part's shop menu is open, and how to buy from it. Desktop garage and phone sheet share this.
export type RepairShop = {
  readonly part: Part | null; // null = menu closed
  readonly open: (part: Part) => void;
  readonly close: () => void;
  readonly buy: (service: Service) => Promise<void>;
};

export const useRepairShop = (bank: Bank, carId: string): RepairShop => {
  const [part, setPart] = useState<Part | null>(null);

  const buy = async (service: Service) => {
    await bank.repair(carId, service);
    setPart(null);
  };

  return { part, open: setPart, close: () => setPart(null), buy };
};