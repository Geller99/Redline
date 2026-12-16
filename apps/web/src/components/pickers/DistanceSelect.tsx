import { DISTANCES } from "../../game/races";
import { pick, type PickerProps } from "./pick";

export const DistanceSelect = ({ config, onChange, disabled }: PickerProps) => (
  <select
    value={config.distanceM}
    disabled={disabled}
    onChange={(e) => pick(e, { ...config, distanceM: Number(e.currentTarget.value) }, onChange)}
  >
    {DISTANCES.map((d) => (
      <option key={d.meters} value={d.meters}>{d.label}</option>
    ))}
  </select>
);