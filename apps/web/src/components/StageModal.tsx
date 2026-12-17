import { useEffect, type ReactNode } from "react";
import "../styles/stageModal.css";

type StageModalProps = {
  readonly open: boolean;
  readonly label: string; // for screen readers: "Private match", "Leave the room?"
  readonly wide?: boolean; // the invite step: code, link and QR side by side
  readonly onClose: () => void; // × , Esc, or a tap on the shade
  readonly children: ReactNode;
};

// A dialog over the track only, like the prototype: the side panels stay in view.
// On a phone it becomes a bottom sheet over everything, with a grab bar on top.
export const StageModal = ({ open, label, wide = false, onClose, children }: StageModalProps) => {
  // Esc closes it, the same as ×
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="stage-modal">
      <div className="stage-shade" onClick={onClose} />
      <section className={wide ? "stage-dialog wide" : "stage-dialog"} role="dialog" aria-modal="true" aria-label={label}>
        <div className="sd-grip" aria-hidden="true" />
        {children}
      </section>
    </div>
  );
};