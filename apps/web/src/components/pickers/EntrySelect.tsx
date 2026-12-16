import { ENTRY_FEES } from "@redline/shared";
import { pick, type PickerProps } from "./pick";

// Practice is free, so the entry only unlocks for paid formats.
export const EntrySelect = ({ config, onChange, disabled }: PickerProps) => (
  <select
    value={config.entry}
    disabled={disabled || config.format === "practice"}
    onChange={(e) => pick(e, { ...config, entry: Number(e.currentTarget.value) }, onChange)}
  >
    {ENTRY_FEES.map((fee) => (
      <option key={fee} value={fee}>{fee} CR</option>
    ))}
  </select>
);