import { useState } from "react";
import { ENTRY_FEES } from "@redline/shared";
import { rulesLine } from "../game/liveText";
import type { RaceSession } from "../hooks/useRaceSession";
import { useBest } from "../hooks/useBest";
import { useCarCheck } from "../hooks/useCarCheck";
import { useLiveMode } from "../hooks/useLiveMode";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { useProfile } from "../hooks/useProfile";
import { CarSelect } from "./pickers/CarSelect";
import { DifficultySelect } from "./pickers/DifficultySelect";
import { DistanceSelect } from "./pickers/DistanceSelect";
import { pick } from "./pickers/pick";
import "../styles/pitSheet.css";
import "../styles/live.css";

type RaceTabProps = {
  readonly session: RaceSession;
};

// RACE (TabRace, DeskRace): the same on a phone and in the desktop left panel. Your car,
// PRIVATE MATCH | OPEN · SOON, the terms, START GAME and BEAT MY BEST. SETTINGS opens distance, difficulty, entry.
// A worn car gets the car check first (the parent swaps it in). BEAT MY BEST opens your link (BestShare);
// it's greyed out until you have a live ¼ mile time to race.
export const RaceTab = ({ session }: RaceTabProps) => {
  const [expanded, setExpanded] = useState(false);
  const wallet = useLiveRoom((s) => s.wallet);
  const openDialog = useLiveMode((s) => s.openDialog);
  const checkBusy = useCarCheck((s) => s.busy);
  const check = useCarCheck((s) => s.check);
  const me = useProfile((s) => s.me);
  const hasBest = me !== null && me.stats.bestQuarterS !== null;
  const { config, changeConfig } = session;
  const picker = { config, onChange: changeConfig, disabled: false };
  const short = wallet !== null && wallet < config.entry;

  // PRIVATE MATCH and START GAME: the car check if the car is worn, otherwise straight to the dialog.
  const goLive = async () => {
    if (!(await check(config.carId))) openDialog("choose");
  };

  return (
    <>
      <div className="sheet-head">
        <span>RACE CLUB · LIVE</span>
        <button type="button" className="sheet-toggle" aria-expanded={expanded} onClick={() => setExpanded((e) => !e)}>
          SETTINGS {expanded ? "⌄" : "⌃"}
        </button>
      </div>
      <div className="pit-car">
        <CarSelect {...picker} />
      </div>
      <div className="mode-segment">
        <button type="button" className="on" disabled={short || checkBusy} onClick={() => void goLive()}>PRIVATE MATCH</button>
        <button type="button" disabled>OPEN · SOON</button>
      </div>
      {expanded && (
        <div className="pit-settings">
          <label>DISTANCE <DistanceSelect {...picker} /></label>
          <label>DIFFICULTY <DifficultySelect {...picker} /></label>
          <label>
            ENTRY
            <select value={config.entry} onChange={(e) => pick(e, { ...config, entry: Number(e.currentTarget.value) }, changeConfig)}>
              {ENTRY_FEES.map((fee) => <option key={fee} value={fee}>{fee} CR</option>)}
            </select>
          </label>
        </div>
      )}
      <p className="sheet-rules">{short ? "Not enough live credits for this entry" : rulesLine(config.distanceM, config.difficulty, config.entry)}</p>
      <div className="race-actions">
        <button type="button" className="race-start" disabled={short || checkBusy} onClick={() => void goLive()}>START GAME</button>
        <button type="button" className="race-best" disabled={!hasBest} onClick={() => me && void useBest.getState().openShare(me.name)}>
          BEAT MY BEST
        </button>
      </div>
    </>
  );
};
