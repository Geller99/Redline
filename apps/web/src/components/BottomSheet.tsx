import type { ReactNode } from "react";
import "../styles/bottomSheet.css";

type BottomSheetProps = {
  readonly title?: string; // "RACE CLUB"; leave out when the content brings its own head (sign-in)
  readonly toggleLabel?: string; // "SETTINGS"; leave out for a sheet that never expands
  readonly expanded: boolean;
  readonly onToggle: () => void;
  readonly children: ReactNode; // the parent decides what shows when expanded
};

// A panel pinned to the bottom of a phone screen, over the track. The parent decides if it's open.
export const BottomSheet = ({ title, toggleLabel, expanded, onToggle, children }: BottomSheetProps) => (
  <section className={expanded ? "bottom-sheet expanded" : "bottom-sheet"}>
    <button type="button" className="sheet-handle" aria-label={expanded ? "Collapse" : "Expand"} onClick={onToggle} />
    {title && (
      <div className="sheet-head">
        <span>{title}</span>
        {toggleLabel && (
          <button type="button" className="sheet-toggle" aria-expanded={expanded} onClick={onToggle}>
            {toggleLabel} {expanded ? "⌄" : "⌃"}
          </button>
        )}
      </div>
    )}
    {children}
  </section>
);