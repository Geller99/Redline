import type { RaceConfig } from "../game/races";
import { useBest } from "../hooks/useBest";
import { BestFlow } from "./BestFlow";
import { BottomSheet } from "./BottomSheet";

type BestSheetProps = {
  readonly config: RaceConfig;
};

const noop = () => {};

// Phone: the best race's drawer. Out of the way while you race the ghost (BestRace), like every race.
export const BestSheet = ({ config }: BestSheetProps) => {
  const racing = useBest((s) => s.status === "racing");
  if (racing) return null;
  return (
    <BottomSheet expanded={false} onToggle={noop}>
      <BestFlow config={config} />
    </BottomSheet>
  );
};
