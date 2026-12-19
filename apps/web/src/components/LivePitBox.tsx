import { useEffect, useState } from "react";
import type { Tier } from "@redline/shared";
import { carName, liveErrorText, mmss, termsLine } from "../game/liveText";
import { serverNow } from "../live/clock";
import { shareRoom } from "../live/share";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { useTicker } from "../hooks/useTicker";
import { PitTiles } from "./PitTiles";
import { TierBar } from "./TierBar";
import { TierCarSelect } from "./TierCarSelect";
import "../styles/livePit.css";

// The live pit lane, like the offline pit: tier, car, ENGINE / TIRES, the terms, one big button.
// It sits where the result was (the phone drawer, the desktop left panel): no dialog.
// · One car change per pit stop: after that the car shows NEXT RACE until you race again.
// · The host's tier bar filters the list; picking a car from another tier moves the room, and the guest's car with it.
// · The guest sees the same screen, tier bar locked.
// · The guest left: the big button becomes SHARE LINK + LEAVE ROOM, and the car is free again.
export const LivePitBox = () => {
  const room = useLiveRoom((s) => s.room);
  const clock = useLiveRoom((s) => s.clock);
  const error = useLiveRoom((s) => s.error);
  const send = useLiveRoom((s) => s.send);
  const leave = useLiveRoom((s) => s.leave);
  const roomTier = room?.settings.tier ?? "street";
  const [tier, setTier] = useState<Tier>(roomTier); // the host's browsing tier
  useTicker(room !== null, 250); // the closing countdown

  // The room moved tier (the host picked, or someone new joined): browse that one.
  useEffect(() => setTier(roomTier), [roomTier]);

  if (!room) return null;
  const me = room.players[room.you];
  const them = room.players.find((_, i) => i !== room.you);
  if (!me) return null;
  const host = room.you === 0;
  const closesIn = room.expiresAt === null ? null : room.expiresAt - serverNow(clock);
  const pitError = error === "car_locked" || error === "rank_locked" || error === "cant_afford" || error === "car_broken" || error === "wrong_tier" ? error : null;

  // The big button: what a rematch looks like from here.
  const bigButton = !them ? (
    <div className="pit-pair">
      <button type="button" className="live-cta" onClick={() => void shareRoom(room.code)}>SHARE LINK</button>
      <button type="button" className="live-cta ghost" onClick={leave}>LEAVE ROOM</button>
    </div>
  ) : me.rematch ? (
    <button type="button" className="live-cta ready" onClick={leave}>REMATCH SENT · TAP TO LEAVE</button>
  ) : (
    <button type="button" className="live-cta" onClick={() => send({ type: "rematch" })}>
      {them.rematch ? "ACCEPT REMATCH" : "REMATCH"}
    </button>
  );

  return (
    <div className="live-pit">
      <TierBar tier={tier} editable={host && !me.carLocked} hostOnly={!host} onPick={setTier} />

      {me.carLocked ? (
        <div className="pit-locked">
          <b>{carName(me.carId)}</b>
          <span>NEXT RACE</span>
        </div>
      ) : (
        <TierCarSelect tier={host ? tier : roomTier} carId={me.carId} disabled={false} onPick={(carId) => send({ type: "car", carId })} />
      )}

      <PitTiles condition={me.condition} credits={room.credits} disabled={false} onRepair={(service) => send({ type: "repair", service })} />

      {pitError && <p className="pit-error">{liveErrorText(pitError)}</p>}

      <p className="pit-terms">
        {!them
          ? <>Room closes in <b>{closesIn === null ? "—" : mmss(closesIn)}</b> unless someone joins · code {room.code}</>
          : <>{termsLine(room.settings)} · pot {room.pot}{closesIn !== null && <> · closes in <b>{mmss(closesIn)}</b></>}</>}
      </p>

      {bigButton}
    </div>
  );
};