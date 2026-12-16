import type { Difficulty } from "@redline/shared";
import { DIFFICULTY_OPTIONS } from "../../game/races";
import { pick, type PickerProps } from "./pick";

export const DifficultySelect = ({ config, onChange, disabled }: PickerProps) => (
  <select
    value={config.difficulty}
    disabled={disabled}
    onChange={(e) => pick(e, { ...config, difficulty: e.currentTarget.value as Difficulty }, onChange)}
  >
    {DIFFICULTY_OPTIONS.map((d) => (
      <option key={d.value} value={d.value}>{d.label}</option>
    ))}
  </select>
);