import { useState } from "react";
import { ENTRY_FEES } from "@redline/shared";
import { rulesLine } from "../game/liveText";
import type { RaceSession } from "../hooks/useRaceSession";
import { selectSignInStep, useAccount } from "../hooks/useAccount";
import { useLiveMode } from "../hooks/useLiveMode";
import { selectInRoom, useLiveRoom } from "../hooks/useLiveRoom";
import { BottomSheet } from "./BottomSheet";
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
// the terms, START GAME (SETTINGS opens distance, difficulty and entry). In a room: the room card. Racing: out of the way.
export const LiveSheet = ({ session }: LiveSheetProps) => {
  const [expanded, setExpanded] = useState(false);
  const inRoom = useLiveRoom(selectInRoom);
  const racing = useLiveRoom((s) => s.room?.phase === "racing");
  const wallet = useLiveRoom((s) => s.wallet);
  const openDialog = useLiveMode((s) => s.openDialog);
  const signInStep = useAccount(selectSignInStep);
  const { config, changeConfig } = session;
  const picker = { config, onChange: changeConfig, disabled: false };
  const short = wallet !== null && wallet < config.entry;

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
      <BottomSheet title="RACE CLUB · LIVE" expanded={false} onToggle={noop}>
        <LobbyBox />
      </BottomSheet>
    );
  }

  return (
    <BottomSheet title="RACE CLUB · LIVE" toggleLabel="SETTINGS" expanded={expanded} onToggle={() => setExpanded((e) => !e)}>
      <div className="pit-car">
        <CarSelect {...picker} />
      </div>
      <div className="mode-segment">
        <button type="button" disabled={short} onClick={() => openDialog("choose")}>PRIVATE MATCH</button>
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
      <button type="button" className="live-cta compact" disabled={short} onClick={() => openDialog("choose")}>START GAME</button>
    </BottomSheet>
  );
};