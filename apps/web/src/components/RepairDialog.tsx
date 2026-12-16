import { useEffect, useRef } from "react";
import { quotes, type Condition, type Part, type Service } from "@redline/shared";
import "../styles/repairDialog.css";

type RepairDialogProps = {
  readonly part: Part | null; // null = closed
  readonly carName: string;
  readonly condition: Condition;
  readonly credits: number;
  readonly onConfirm: (service: Service) => void;
  readonly onClose: () => void;
};

const TITLES: Record<Part, string> = { engine: "Engine service", tires: "Tire service" };

const JOBS: Record<Service, string> = {
  rebuild: "Rebuild",
  patch: "Patch",
  newTires: "New tires",
  usedTires: "Used tires",
};

// The shop's menu for one part. Each job is its own button: tap the price to buy it.
export const RepairDialog = ({ part, carName, condition, credits, onConfirm, onClose }: RepairDialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // <dialog> is opened and closed by calling methods on the element, not by a prop.
  // This effect keeps the element in step with the `part` prop.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (part && !dialog.open) dialog.showModal();
    if (!part && dialog.open) dialog.close();
  }, [part]);

  const health = part === "engine" ? condition.engineHealth : condition.tireHealth;
  const menu = part ? quotes(credits, condition, part) : [];

  return (
    <dialog ref={dialogRef} className="repair-dialog" onClose={onClose}>
      {part && (
        <>
          <div className="repair-head">
            <span>GARAGE SERVICE</span>
            <button type="button" className="repair-x" aria-label="Cancel" onClick={onClose}>×</button>
          </div>
          <h2>{TITLES[part]}</h2>
          <p>{carName} · {Math.floor(health)}% now</p>
          {menu.map((quote) => (
            <div className="quote" key={quote.service}>
              <span>{JOBS[quote.service]} · {Math.floor(quote.healthAfter)}%</span>
              <button
                type="button"
                className="confirm"
                disabled={quote.cost > credits}
                onClick={() => onConfirm(quote.service)}
              >
                {quote.cost} CR
              </button>
            </div>
          ))}
          <div className="quote">
            <span>Wallet</span>
            <b>{credits} CR</b>
          </div>
        </>
      )}
    </dialog>
  );
};