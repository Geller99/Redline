import { useState } from "react";
import { ENTRY_FEES } from "@redline/shared";
import { rulesLine } from "../game/liveText";
import type { RaceSession } from "../hooks/useRaceSession";
import { selectSignInStep, useAccount } from "../hooks/useAccount";
import { useCarCheck } from "../hooks/useCarCheck";
import { useLiveMode } from "../hooks/useLiveMode";
import { selectInRoom, useLiveRoom } from "../hooks/useLiveRoom";
import { BottomSheet } from "./BottomSheet";
import { CarCheck } from "./CarCheck";
import { LobbyBox } from "./LobbyBox";
import { SignInFlow } from "./SignInFlow";
import { CarSelect } from "./pickers/CarSelect";
import { DifficultySelect } from "./pickers/DifficultySelect";
import { DistanceSelect } from "./pickers/DistanceSelect";
import { pick } from "./pickers/pick";
import "../styles/pitSheet.css";
import "../styles/live.css";

type LiveSheetProps = {
  readonly session: RaceSession;
};

const noop = () => {};

// Phone, LIVE on, like the prototype. Signed out: the sign-in steps. No room: your car, PRIVATE MATCH | OPEN · SOON,
// the terms, START GAME (SETTINGS opens distance, difficulty and entry). A worn car: the car check first.
// In a room: the room card (after a race it brings its own head). Racing: out of the way.
export const LiveSheet = ({ session }: LiveSheetProps) => {
  const [expanded, setExpanded] = useState(false);
  const inRoom = useLiveRoom(selectInRoom);
  const racing = useLiveRoom((s) => s.room?.phase === "racing");
  const afterRace = useLiveRoom((s) => s.result !== null && (s.room?.phase === "result" || s.room?.phase === "waiting"));
  const checking = useCarCheck((s) => s.carId !== null);
  const checkBusy = useCarCheck((s) => s.busy);
  const check = useCarCheck((s) => s.check);
  const wallet = useLiveRoom((s) => s.wallet);
  const openDialog = useLiveMode((s) => s.openDialog);
  const signInStep = useAccount(selectSignInStep);
  const { config, changeConfig } = session;
  const picker = { config, onChange: changeConfig, disabled: false };
  const short = wallet !== null && wallet < config.entry;

  // PRIVATE MATCH and START GAME: the car check if the car is worn, otherwise straight to the dialog.
  const goLive = async () => {
    if (!(await check(config.carId))) openDialog("choose");
  };

  if (racing) return null;

  // Not signed in yet (or no driver name): the steps bring their own head, so the sheet has none.
  if (signInStep) {
    return (
      <BottomSheet expanded={false} onToggle={noop}>
        <SignInFlow />
      </BottomSheet>
    );
  }

  if (inRoom) {
    return (
      <BottomSheet title={afterRace ? undefined : "RACE CLUB · LIVE"} expanded={false} onToggle={noop}>
        <LobbyBox />
      </BottomSheet>
    );
  }

  // The car check swaps the drawer's contents in place: no dialog. It brings its own head.
  if (checking) {
    return (
      <BottomSheet expanded={false} onToggle={noop}>
        <CarCheck onGo={() => openDialog("choose")} />
      </BottomSheet>
    );
  }

  return (
    <BottomSheet title="RACE CLUB · LIVE" toggleLabel="SETTINGS" expanded={expanded} onToggle={() => setExpanded((e) => !e)}>
      <div className="pit-car">
        <CarSelect {...picker} />
      </div>
      <div className="mode-segment">
        <button type="button" disabled={short || checkBusy} onClick={() => void goLive()}>PRIVATE MATCH</button>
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
      <button type="button" className="live-cta compact" disabled={short || checkBusy} onClick={() => void goLive()}>START GAME</button>
    </BottomSheet>
  );
};