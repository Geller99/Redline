import type { ReactNode } from "react";
import { SoundButton } from "./SoundButton";
import "../styles/header.css";

type ShellHeaderProps = {
  readonly muted: boolean;
  readonly onToggleSound: () => void;
  readonly onReset: () => void; // ↻: back to the line (asks first if it would forfeit a series)
  readonly children?: ReactNode; // extra header buttons, placed before ↻ (the LIVE pill)
};

// Desktop top bar: logo left; LIVE, ↻ and ♪ right.
export const ShellHeader = ({ muted, onToggleSound, onReset, children }: ShellHeaderProps) => (
  <header className="shell-header">
    <div className="brand">
      <h1>
        RED<b>LINE</b>
      </h1>
      <small>SHIFT CLUB</small>
    </div>
    <div className="header-actions">
      {children}
      <button type="button" className="header-button reset" aria-label="Back to the line" onClick={onReset}>
        ↻
      </button>
      <SoundButton muted={muted} onToggle={onToggleSound} />
    </div>
  </header>
);