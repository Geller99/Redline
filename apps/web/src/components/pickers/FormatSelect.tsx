import type { Format } from "@redline/shared";
import { FORMAT_LABELS } from "../../game/races";
import { pick, type PickerProps } from "./pick";

const FORMATS: readonly Format[] = ["practice", "bestOf1", "bestOf3"];

export const FormatSelect = ({ config, onChange, disabled }: PickerProps) => (
  <select
    value={config.format}
    disabled={disabled}
    onChange={(e) => pick(e, { ...config, format: e.currentTarget.value as Format }, onChange)}
  >
    {FORMATS.map((f) => (
      <option key={f} value={f}>{FORMAT_LABELS[f]}</option>
    ))}
  </select>
);