import { leavePenaltyFor } from "@redline/shared";
import { useLiveMode } from "../hooks/useLiveMode";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { StageModal } from "./StageModal";

// "Leave the room?" What it costs depends on when:
// the lobby (before the start): half your stake, to the other driver. Mid-race: you forfeit your stake.
// Waiting or after the result: nothing.
export const LeaveDialog = () => {
  const open = useLiveMode((s) => s.confirmingLeave);
  const cancel = useLiveMode((s) => s.cancelLeave);
  const room = useLiveRoom((s) => s.room);
  const leave = useLiveRoom((s) => s.leave);
  if (!room) return null;

  const other = room.players.find((_, i) => i !== room.you)?.name ?? "the other driver";
  const penalty = leavePenaltyFor(room.settings.stake);
  const body =
    room.phase === "lobby" ? (
      <>Leaving now costs <b>{penalty} CR</b>, half your stake, and {other} keeps it.</>
    ) : room.phase === "racing" ? (
      <>Leaving now forfeits your <b>{room.settings.stake} CR</b> stake, and {other} takes the pot.</>
    ) : (
      <>Leave this private room and return to the Race Club?</>
    );

  return (
    <StageModal open={open} label="Leave the room?" onClose={cancel}>
      <div className="sd-head">
        <span>LEAVE THE ROOM?</span>
        <button type="button" className="sd-close" aria-label="Close" onClick={cancel}>×</button>
      </div>
      <p className="sd-body">{body}</p>
      <div className="sd-actions">
        <button type="button" onClick={cancel}>STAY</button>
        <button
          type="button"
          className="sd-danger"
          onClick={() => {
            cancel();
            leave();
          }}
        >
          {room.phase === "lobby" ? `LEAVE · −${penalty} CR` : "LEAVE"}
        </button>
      </div>
    </StageModal>
  );
};