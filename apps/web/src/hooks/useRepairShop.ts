import { useState } from "react";
import { conditionOf, quotes, type Part, type Service } from "@redline/shared";
import type { Bank } from "../game/bank/bank";
import { repairEntry } from "../game/feedText";
import { useTrackside } from "./useTrackside";

// Which part's shop menu is open, and how to buy from it. Desktop garage and phone sheet share this.
export type RepairShop = {
  readonly part: Part | null; // null = menu closed
  readonly open: (part: Part) => void;
  readonly close: () => void;
  readonly buy: (service: Service) => Promise<void>;
};

export const useRepairShop = (bank: Bank, carId: string): RepairShop => {
  const [part, setPart] = useState<Part | null>(null);
  const post = useTrackside((s) => s.post); // finished jobs show up in the trackside feed

  const buy = async (service: Service) => {
    // Price it before paying, so the feed can say what it cost (the bank re-checks it anyway).
    const menu = part ? quotes(bank.credits, conditionOf(bank.garage, carId), part) : [];
    const quote = menu.find((q) => q.service === service);
    const done = await bank.repair(carId, service);
    if (done && quote) post(repairEntry(service, carId, quote.cost)); // only when the shop actually did the job
    setPart(null);
  };

  return { part, open: setPart, close: () => setPart(null), buy };
};