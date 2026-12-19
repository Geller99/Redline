import { fixBoth, fixBothBill, garageCar } from "@redline/shared";
import { carName, wornSince } from "../game/liveText";
import { useCarCheck } from "../hooks/useCarCheck";
import { PitTiles } from "./PitTiles";
import "../styles/live.css";

type CarCheckProps = {
  readonly onGo: () => void; // carry on to going live (the Private Match dialog)
};

// The car check (CarCheck design), in the drawer before going live when engine or tires are under 75%:
// what's worn, the real pit lane repair tiles, then RACE AS IS or FIX BOTH. The wrench on the RACE tab opens
// the same thing as the pit (any time, any condition): PIT · CAR, the tiles, then DONE or FIX BOTH.
// FIX BOTH is always 20% off: the full price struck through, then what you pay.
export const CarCheck = ({ onGo }: CarCheckProps) => {
  const carId = useCarCheck((s) => s.carId);
  const report = useCarCheck((s) => s.report);
  const busy = useCarCheck((s) => s.busy);
  const pit = useCarCheck((s) => s.pit);
  const fix = useCarCheck((s) => s.fix);
  const close = useCarCheck((s) => s.close);

  if (!carId || !report) return null;
  const car = garageCar(report, carId);
  const both = fixBoth(report.balance, car); // null: can't afford the bill (or nothing to fix)
  const bill = both ? fixBothBill(both) : null;

  const raceAsIs = () => {
    close();
    onGo();
  };

  // Both fixes in one request. Before going live: once they're in, straight on. From the wrench: stay and see them.
  const fixAndGo = async () => {
    if (!both || !(await fix(both.map((job) => job.service)))) return;
    if (pit) return;
    close();
    onGo();
  };

  return (
    <>
      <div className="sheet-head cc-head">
        <span>{pit ? `PIT · ${carName(carId).toUpperCase()}` : "CAR CHECK"}</span>
        <button type="button" className="sheet-toggle" onClick={close}>{pit ? "← RACE" : "← BACK"}</button>
      </div>
      <p className="cc-line">
        {pit ? (
          "Engine and tires as they stand. Fix one, both, or leave it."
        ) : (
          <>
            {carName(carId)} is <b>worn</b>{wornSince(car.racesSinceFix)}. Worn parts make it slower.
          </>
        )}
      </p>
      <PitTiles condition={car} credits={report.balance} disabled={busy} onRepair={(service) => void fix([service])} />
      <div className="cc-actions">
        <button type="button" className="cc-ghost" disabled={busy} onClick={pit ? close : raceAsIs}>{pit ? "DONE" : "RACE AS IS"}</button>
        <button type="button" className="cc-go" disabled={busy || !both} onClick={() => void fixAndGo()}>
          FIX BOTH
          {bill && bill.price < bill.full && <s className="cc-was">{bill.full}</s>}
          {bill && ` · ${bill.price} CR`}
        </button>
      </div>
    </>
  );
};
