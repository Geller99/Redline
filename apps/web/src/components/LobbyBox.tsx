import { serverNow } from "../live/clock";
import { carName, credits, mmss, termsLine } from "../game/liveText";
import { useLiveGears } from "../hooks/useLiveGears";
import { useLiveMode } from "../hooks/useLiveMode";
import { useLivePit } from "../hooks/useLivePit";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { useTicker } from "../hooks/useTicker";
import { LivePitBox } from "./LivePitBox";
import { LiveResultBox } from "./LiveResultBox";
import { MatchBox } from "./MatchBox";
import { CrewTag } from "./CrewTag";
import { TierCarSelect } from "./TierCarSelect";
import "../styles/live.css";

const LOBBY_S = 10; // matches the server's LOBBY_MS: the bar is full at 10 s
const URGENT_MS = 30_000; // the last 30 s before the room closes: LEAVE turns red

// The room card (left panel on desktop, the sheet on a phone), like the prototype:
// waiting → who's in + invite · lobby → timer, car, READY · racing → gears ·
// after a race → screen 1, the result (its own head, no LEAVE) → BACK TO MATCH → screen 2 (ROOM code + LEAVE,
// rematch, PIT LANE) → PIT LANE swaps in the pit lane in the same spot (← RESULT goes back to screen 2).
export const LobbyBox = () => {
  const room = useLiveRoom((s) => s.room);
  const result = useLiveRoom((s) => s.result);
  const matchView = useLiveRoom((s) => s.matchView);
  const reconnecting = useLiveRoom((s) => s.status === "reconnecting");
  const clock = useLiveRoom((s) => s.clock);
  const send = useLiveRoom((s) => s.send);
  const gears = useLiveGears((s) => s.gears);
  const askLeave = useLiveMode((s) => s.askLeave);
  const openDialog = useLiveMode((s) => s.openDialog);
  const pitOpen = useLivePit((s) => s.open);
  const hidePit = useLivePit((s) => s.hide);
  useTicker(room !== null && room.phase !== "racing"); // re-render 5×/s while a timer runs

  if (!room) return null;
  const me = room.players[room.you];
  const { phase } = room;
  const afterRace = phase === "result" || (phase === "waiting" && result !== null); // the result stays up after the guest leaves
  const secondsLeft = room.startsAt === null ? LOBBY_S : Math.max(0, (room.startsAt - serverNow(clock)) / 1000);
  const closesIn = room.expiresAt === null ? null : room.expiresAt - serverNow(clock);
  const urgent = closesIn !== null && closesIn <= URGENT_MS && phase !== "lobby";
  const inPit = afterRace && pitOpen;
  // An open room has no code to share: OPEN MATCH · DRIVER FOUND (OpenHuman, OpenCrew).
  const name = room.settings.open ? "OPEN MATCH" : `ROOM ${room.code}`;
  const stage = phase === "racing" ? " · RACING" : room.settings.open && phase !== "result" ? " · DRIVER FOUND" : "";
  const heading = `${name}${stage}${reconnecting ? " · RECONNECTING…" : ""}`;

  // Screen 1: the result brings its own head (RESULT · ROOM code, RACE REPORT), so no LEAVE here.
  if (afterRace && !matchView) {
    return (
      <div className="seriesbox lobby">
        <LiveResultBox />
      </div>
    );
  }

  // Each driver's status on the right: ready or not in the lobby, their gear mid-race.
  const status = (seat: number, connected: boolean, ready: boolean): string =>
    phase === "racing" ? (connected ? `G${gears[seat] ?? 1}` : "DROPPED") : !connected ? "RECONNECTING…" : ready ? "READY" : "NOT READY";

  return (
    <div className="seriesbox lobby">
      {inPit ? (
        <div className="lobby-head">
          <b>PIT LANE · <span className="pit-wallet">{credits(room.credits)}</span></b>
          {/* back to the result: the result is still there, the pit lane just sat on top of it */}
          {result && <button type="button" onClick={hidePit}>← RESULT</button>}
        </div>
      ) : (
        <div className="lobby-head">
          <b>{heading}</b>
          {/* no LEAVE mid-race here: the LIVE pill asks, since leaving then forfeits. Red when the room's about to close. */}
          {phase !== "racing" && <button type="button" className={urgent ? "urgent" : ""} onClick={askLeave}>LEAVE</button>}
        </div>
      )}

      {inPit ? (
        <LivePitBox />
      ) : afterRace ? (
        <MatchBox />
      ) : (
        <>
          {phase !== "racing" && <p className="lobby-terms">{termsLine(room.settings)} · pot {room.pot}</p>}

          <ul className="lobby-players">
            {room.players.map((p, i) => (
              <li key={i} className={i === room.you ? "you" : "them"}>
                <span>
                  <b>{p.name}{i === room.you ? " (you)" : ""}{p.crew && <CrewTag crew={p.crew} />}</b>
                  <small>{carName(p.carId)} · {Math.round(p.condition.engineHealth)}% / {Math.round(p.condition.tireHealth)}%</small>
                </span>
                <em className={p.ready && phase === "lobby" ? "ready" : ""}>{status(i, p.connected, p.ready)}</em>
              </li>
            ))}
          </ul>

          {phase === "waiting" && (
            <>
              <p className="lobby-wait">
                <i />Waiting for a driver…
                {closesIn !== null && <span>closes in {mmss(closesIn)}</span>}
              </p>
              {!room.settings.open && <button type="button" className="live-cta ghost" onClick={() => openDialog("room")}>SHARE THE CODE</button>}
            </>
          )}

          {phase === "lobby" && me && (
            <>
              <div className="lobby-timer">
                <span>RACE STARTS IN</span>
                <b>{mmss(secondsLeft * 1000)}</b>
              </div>
              <div className="lobby-bar"><i style={{ width: `${(secondsLeft / LOBBY_S) * 100}%` }} /></div>
              <TierCarSelect tier={room.settings.tier} carId={me.carId} disabled={me.ready} onPick={(carId) => send({ type: "car", carId })} />
              <button
                type="button"
                className={me.ready ? "live-cta ready" : "live-cta"}
                onClick={() => send({ type: me.ready ? "unready" : "ready" })}
              >
                {me.ready ? "READY ✓ · TAP TO UNDO" : "I'M READY"}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
};