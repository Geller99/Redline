import { useEffect, useState } from "react";
import { carName, mmss } from "../game/liveText";
import { serverNow } from "../live/clock";
import { copyRoomLink, shareRoom } from "../live/share";
import { useLivePit } from "../hooks/useLivePit";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { useTicker } from "../hooks/useTicker";
import "../styles/live.css";

const time = (t: number | null | undefined): string => (t == null ? "DNF" : `${t.toFixed(3)} s`);
const URGENT_MS = 30_000; // the last 30 s: the countdown turns red

// Screen 2, BACK TO MATCH (RoomMatch · RoomLeft): both drivers with the rematch on the other driver's row,
// the room's countdown and PIT LANE. Rematch is two-way: tap REMATCH → they see ACCEPT / DECLINE.
// Both in → the next race starts at once. CANCEL or DECLINE = leave the room.
// The guest left: the host has the rest of the 90 s to bring someone new in (SHARE LINK · COPY LINK).
// LEAVE (in the room card's head) appears only on this screen.
export const MatchBox = () => {
  const result = useLiveRoom((s) => s.result);
  const seat = useLiveRoom((s) => s.resultSeat);
  const rivalName = useLiveRoom((s) => s.rivalName);
  const room = useLiveRoom((s) => s.room);
  const clock = useLiveRoom((s) => s.clock);
  const send = useLiveRoom((s) => s.send);
  const leave = useLiveRoom((s) => s.leave);
  const openPit = useLivePit((s) => s.show);
  const [copied, setCopied] = useState(false);
  useTicker(room !== null, 250); // the closing countdown

  useEffect(() => setCopied(false), [result]);

  if (!result || !room) return null;
  const me = room.players[room.you];
  const them = room.players.find((_, i) => i !== room.you); // gone once they leave
  const theirSeat = seat === 0 ? 1 : 0;
  const closesIn = room.expiresAt === null ? null : room.expiresAt - serverNow(clock);
  const closingClass = closesIn !== null && closesIn <= URGENT_MS ? "lr-closing urgent" : "lr-closing";
  const rematch = () => send({ type: "rematch" });

  // The right side of their row: what you can do about a rematch right now.
  const theirAction = !them ? (
    <em>LEFT</em>
  ) : me?.rematch ? (
    <div className="lr-act">
      <em className="sent">SENT</em>
      <button type="button" className="ghost" onClick={leave}>CANCEL</button>
    </div>
  ) : them.rematch ? (
    <div className="lr-act">
      <button type="button" onClick={rematch}>ACCEPT</button>
      <button type="button" className="ghost" onClick={leave}>DECLINE</button>
    </div>
  ) : (
    <div className="lr-act">
      <button type="button" onClick={rematch}>REMATCH</button>
    </div>
  );

  return (
    <div className="live-result">
      <ul className="lobby-players">
        <li className="you">
          <span>
            <b>{me?.name ?? "You"} (you){result.winner === seat && <i className="lr-win">WINNER</i>}</b>
            <small>{me ? carName(me.carId) : ""} · {time(result.timesS[seat])}</small>
          </span>
        </li>
        <li className="them">
          <span>
            <b>{them?.name ?? rivalName}{result.winner === theirSeat && them && <i className="lr-win">WINNER</i>}</b>
            <small>{them ? `${carName(them.carId)} · ${time(result.timesS[theirSeat])}` : "Left the room"}</small>
          </span>
          {theirAction}
        </li>
      </ul>

      {them ? (
        closesIn !== null && (
          <p className={closingClass}>Room closes in <b>{mmss(closesIn)}</b> unless you both rematch</p>
        )
      ) : (
        <>
          <p className={closingClass}>
            Room closes in <b>{closesIn === null ? "—" : mmss(closesIn)}</b> · anyone with code {room.code} can join
          </p>
          <div className="lr-pair">
            <button type="button" className="live-cta compact" onClick={() => void shareRoom(room.code)}>SHARE LINK</button>
            <button type="button" className="live-cta compact ghost" onClick={() => void copyRoomLink(room.code).then((r) => setCopied(r === "copied"))}>
              {copied ? "COPIED ✓" : "COPY LINK"}
            </button>
          </div>
        </>
      )}

      <button type="button" className="live-cta compact pit" onClick={openPit}>PIT LANE</button>
    </div>
  );
};
