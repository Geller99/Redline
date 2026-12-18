import { useEffect, useState } from "react";
import { carName, mmss, resultWords } from "../game/liveText";
import { serverNow } from "../live/clock";
import { copyRoomLink, shareClip, shareRoom, type ShareOutcome } from "../live/share";
import { useClip } from "../hooks/useClip";
import { useLivePit } from "../hooks/useLivePit";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { useTicker } from "../hooks/useTicker";
import "../styles/live.css";

const time = (t: number | null | undefined): string => (t == null ? "DNF" : `${t.toFixed(3)} s`);

// The result card: the money, both drivers, and the rematch on the other driver's row.
// Rematch is two-way: tap REMATCH on their name → they see ACCEPT / DECLINE on yours.
// Both in → the next race starts at once. CANCEL or DECLINE = leave the room.
// Nobody rematches → the room closes for both after 90 s. The guest leaves → the host can invite someone new.
// PIT LANE swaps this card for the pit lane (repairs, car, the host's tier) in the same spot.
export const LiveResultBox = () => {
  const result = useLiveRoom((s) => s.result);
  const seat = useLiveRoom((s) => s.resultSeat);
  const rivalName = useLiveRoom((s) => s.rivalName);
  const stake = useLiveRoom((s) => s.resultStake);
  const room = useLiveRoom((s) => s.room);
  const clock = useLiveRoom((s) => s.clock);
  const send = useLiveRoom((s) => s.send);
  const leave = useLiveRoom((s) => s.leave);
  const openPit = useLivePit((s) => s.show);
  const clip = useClip((s) => s.status);
  const blob = useClip((s) => s.blob);
  const ext = useClip((s) => s.ext);
  const [copied, setCopied] = useState(false);
  const [video, setVideo] = useState<ShareOutcome | null>(null);
  useTicker(room !== null, 250); // the closing countdown

  // A new result starts fresh.
  useEffect(() => {
    setCopied(false);
    setVideo(null);
  }, [result]);

  if (!result || !room) return null;
  const words = resultWords(result, seat, rivalName, stake);
  const tone = result.winner === null ? "even" : words.won ? "won" : "lost";
  const me = room.players[room.you];
  const them = room.players.find((_, i) => i !== room.you); // gone once they leave
  const theirSeat = seat === 0 ? 1 : 0;
  const closesIn = room.expiresAt === null ? null : room.expiresAt - serverNow(clock);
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
      {/* phone: the verdict, big (desktop has it on the track) */}
      <div className="lr-verdict">
        <strong className={tone}>{words.title}</strong>
      </div>

      <div className="lr-money">
        <b className={tone}>{words.money}</b>
        <small>{words.line}</small>
      </div>

      <ul className="lobby-players">
        <li className="you">
          <span>
            <b>{me?.name ?? "You"} (you){result.winner === seat && <i className="lr-win">WINNER</i>}</b>
            <small>{me ? carName(me.carId) : ""} · {time(result.timesS[seat])}</small>
          </span>
        </li>
        <li className="them">
          <span>
            <b>{them?.name ?? rivalName}{result.winner === theirSeat && <i className="lr-win">WINNER</i>}</b>
            <small>{them ? `${carName(them.carId)} · ${time(result.timesS[theirSeat])}` : "Left the room"}</small>
          </span>
          {theirAction}
        </li>
      </ul>

      {/* the guest left: the host has the rest of the 90 s to bring someone new in */}
      {!them && (
        <>
          <p className={closesIn !== null && closesIn <= 30_000 ? "lr-closing urgent" : "lr-closing"}>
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

      {them && closesIn !== null && (
        <p className={closesIn <= 30_000 ? "lr-closing urgent" : "lr-closing"}>
          Room closes in <b>{mmss(closesIn)}</b> unless you both rematch
        </p>
      )}

      {/* PIT LANE next to the race video (filmed on this device, ready a moment after the verdict) */}
      <div className={clip !== "none" ? "lr-pair" : ""}>
        <button type="button" className="live-cta compact pit" onClick={openPit}>PIT LANE</button>
        {clip !== "none" && (
          <button
            type="button"
            className="live-cta compact ghost"
            disabled={clip !== "ready" || !blob}
            onClick={() => blob && void shareClip(blob, ext, room.code).then(setVideo)}
          >
            {clip === "recording" ? "PREPARING VIDEO…" : clip === "unsupported" ? "NO VIDEO HERE" : video === "saved" ? "VIDEO SAVED ✓" : "SHARE VIDEO"}
          </button>
        )}
      </div>
    </div>
  );
};