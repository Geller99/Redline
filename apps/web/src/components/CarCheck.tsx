import { fixBoth, garageCar } from "@redline/shared";
import { carName, wornSince } from "../game/liveText";
import { useCarCheck } from "../hooks/useCarCheck";
import { PitTiles } from "./PitTiles";
import "../styles/live.css";

type CarCheckProps = {
  readonly onGo: () => void; // carry on to going live (the Private Match dialog)
};

// The car check (CarCheck design), in the drawer before going live when engine or tires are under 75%:
// what's worn, the real pit lane repair tiles, then RACE AS IS or FIX BOTH.
export const CarCheck = ({ onGo }: CarCheckProps) => {
  const carId = useCarCheck((s) => s.carId);
  const report = useCarCheck((s) => s.report);
  const busy = useCarCheck((s) => s.busy);
  const fix = useCarCheck((s) => s.fix);
  const close = useCarCheck((s) => s.close);

  if (!carId || !report) return null;
  const car = garageCar(report, carId);
  const both = fixBoth(report.balance, car); // null: can't afford both (or nothing to fix)
  const total = both?.reduce((sum, job) => sum + job.cost, 0) ?? null;

  const raceAsIs = () => {
    close();
    onGo();
  };

  // Both fixes in one request; once they're in, straight on to going live.
  const fixAndGo = async () => {
    if (!both || !(await fix(both.map((job) => job.service)))) return;
    close();
    onGo();
  };

  return (
    <>
      <div className="sheet-head cc-head">
        <span>CAR CHECK</span>
        <button type="button" className="sheet-toggle" onClick={close}>← BACK</button>
      </div>
      <p className="cc-line">
        {carName(carId)} is <b>worn</b>{wornSince(car.racesSinceFix)}. Worn parts make it slower.
      </p>
      <PitTiles condition={car} credits={report.balance} disabled={busy} onRepair={(service) => void fix([service])} />
      <div className="cc-actions">
        <button type="button" className="cc-ghost" disabled={busy} onClick={raceAsIs}>RACE AS IS</button>
        <button type="button" className="cc-go" disabled={busy || !both} onClick={() => void fixAndGo()}>
          {total === null ? "FIX BOTH" : `FIX BOTH · ${total} CR`}
        </button>
      </div>
    </>
  );
};
