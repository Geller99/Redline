import type { ShiftLine } from "../game/report";
import { offByText } from "../game/reportFormat";

type ShiftRowProps = {
  readonly shift: ShiftLine;
};

// One line of telemetry: which gear change, at what RPM, and how far off redline.
export const ShiftRow = ({ shift }: ShiftRowProps) => (
  <div>
    <span>G{shift.fromGear} → {shift.fromGear + 1}</span>
    <span>{shift.rpm} RPM</span>
    <span className={shift.score >= 90 ? "good" : "bad"}>{offByText(shift.offBy)}</span>
  </div>
);