import { OVERHEAT_HEAT } from "@redline/shared";

// V19's engine temp gauge: green while cool, amber from 55%, red once it overheats.
export type TempLevel = "cool" | "hot" | "overheat";

const HOT_HEAT = 55;

export const tempLevel = (heat: number): TempLevel =>
  heat >= OVERHEAT_HEAT ? "overheat" : heat >= HOT_HEAT ? "hot" : "cool";

export const TEMP_LABELS: Record<TempLevel, string> = { cool: "COOL", hot: "HOT", overheat: "OVERHEAT" };