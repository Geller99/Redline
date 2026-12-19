import { useState } from "react";
import { ENTRY_FEES, OPEN_STAKES, roster } from "@redline/shared";
import { matchErrorText, openRulesLine, rulesLine } from "../game/liveText";
import type { RaceSession } from "../hooks/useRaceSession";
import { useBest } from "../hooks/useBest";
import { useCarCheck } from "../hooks/useCarCheck";
import { useLiveMode } from "../hooks/useLiveMode";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { useMatchmaking } from "../hooks/useMatchmaking";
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

// RACE (TabRace, DeskRace, OpenPick): the same on a phone and in the desktop left panel. Your car,
// PRIVATE MATCH | OPEN MATCH, the terms, then START GAME (private: SETTINGS opens distance, difficulty, entry)
// or 50 | 100 CR and FIND RACE (open: ¼ mile, your car's tier, a human in 14 s or a crew driver).
// A worn car gets the car check first (the parent swaps it in). BEAT MY RUN opens your link (BestShare);
// it's greyed out until you have a live ¼ mile time to race.
export const RaceTab = ({ session }: RaceTabProps) => {
  const [expanded, setExpanded] = useState(false);
  const wallet = useLiveRoom((s) => s.wallet);
  const openDialog = useLiveMode((s) => s.openDialog);
  const checkBusy = useCarCheck((s) => s.busy);
  const check = useCarCheck((s) => s.check);
  const me = useProfile((s) => s.me);
  const hasBest = me !== null && me.stats.bestQuarterS !== null;
  const mode = useMatchmaking((s) => s.mode);
  const stake = useMatchmaking((s) => s.stake);
  const finding = useMatchmaking((s) => s.busy);
  const matchError = useMatchmaking((s) => s.error);
  const { setMode, setStake, find, clearPending } = useMatchmaking.getState();
  const { config, changeConfig } = session;
  const picker = { config, onChange: changeConfig, disabled: false };
  const open = mode === "open";
  const tier = roster.find((c) => c.id === config.carId)?.tier ?? "sport";
  const short = wallet !== null && wallet < (open ? stake : config.entry);

  // START GAME: the car check if the car is worn, otherwise straight to the dialog.
  const goLive = async () => {
    clearPending(); // the car check's next step is the private match dialog, not a search
    if (!(await check(config.carId))) openDialog("choose");
  };

  const rules = short
    ? `Not enough live credits for this ${open ? "stake" : "entry"}`
    : open && matchError ? matchErrorText(matchError)
    : open ? openRulesLine(tier, stake)
    : rulesLine(config.distanceM, config.difficulty, config.entry);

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
        <button type="button" className={open ? "" : "on"} aria-pressed={!open} onClick={() => setMode("private")}>PRIVATE MATCH</button>
        <button type="button" className={open ? "on" : ""} aria-pressed={open} onClick={() => setMode("open")}>OPEN MATCH</button>
      </div>
      {open && (
        <div className="mode-segment">
          {OPEN_STAKES.map((s) => (
            <button key={s} type="button" className={s === stake ? "on" : ""} aria-pressed={s === stake} onClick={() => setStake(s)}>{s} CR</button>
          ))}
        </div>
      )}
      {expanded && !open && (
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
      <p className="sheet-rules">{rules}</p>
      <div className="race-actions">
        {open ? (
          <button type="button" className="race-start" disabled={short || checkBusy || finding} onClick={() => void find(config.carId)}>FIND RACE</button>
        ) : (
          <button type="button" className="race-start" disabled={short || checkBusy} onClick={() => void goLive()}>START GAME</button>
        )}
        <button type="button" className="race-best" disabled={!hasBest} onClick={() => me && void useBest.getState().openShare(me.name)}>
          BEAT MY RUN
        </button>
      </div>
    </>
  );
};
