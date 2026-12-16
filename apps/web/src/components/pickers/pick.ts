import type { ChangeEvent } from "react";
import type { RaceConfig } from "../../game/races";

// What every race picker takes: the current picks, where to send a change, and whether it's locked.
export type PickerProps = {
  readonly config: RaceConfig;
  readonly onChange: (next: RaceConfig) => void;
  readonly disabled: boolean;
};

// Hand focus back to the page so Space shifts instead of reopening the dropdown, then report the pick.
export const pick = (event: ChangeEvent<HTMLSelectElement>, next: RaceConfig, onChange: (next: RaceConfig) => void): void => {
  event.currentTarget.blur();
  onChange(next);
};