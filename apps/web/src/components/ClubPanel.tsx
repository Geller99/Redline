import type { CarProfile, Tier } from "@redline/shared";
import type { Bank } from "../game/bank/bank";
import { selectSignInStep, useAccount } from "../hooks/useAccount";
import { useLiveMode } from "../hooks/useLiveMode";
import { selectInRoom, useLiveRoom } from "../hooks/useLiveRoom";
import type { RaceSession } from "../hooks/useRaceSession";
import { LivePanel } from "./LivePanel";
import { LobbyBox } from "./LobbyBox";
import { RacePanel } from "./RacePanel";
import { SeriesBox } from "./SeriesBox";
import { SignInFlow } from "./SignInFlow";
import { TracksideFeed } from "./TracksideFeed";

type ClubPanelProps = {
  readonly session: RaceSession;
  readonly bank: Bank;
};

const TIER_NUMBER: Record<Tier, number> = { street: 1, sport: 2, elite: 3 };

// A result is up and the room is between races (result, or waiting after the guest left).
const inRoomAfterRace = (hasResult: boolean, phase: string | undefined): boolean =>
  hasResult && (phase === "result" || phase === "waiting");

const carLine = (car: CarProfile): string => `${car.displayName} · ${car.engineName} · ${car.drivetrain}`;

// The left panel: what you race, for how much, against whom, and what's happened at the track.
// LIVE on: the series box becomes the live box (mode, entry, START GAME), then the room card once you're in a room.
// LIVE on but signed out (DeskAccEmail/Code/Name): just the sign-in steps in the live box, then Trackside.
export const ClubPanel = ({ session, bank }: ClubPanelProps) => {
  const [you, rival] = session.setup.racers;
  const live = useLiveMode((s) => s.live);
  const inRoom = useLiveRoom(selectInRoom);
  const signingIn = useAccount(selectSignInStep) !== null;
  // After a live race (DeskRoomResult): the room card and Trackside only, no title or race settings.
  const afterRace = useLiveRoom((s) => inRoomAfterRace(s.result !== null, s.room?.phase));

  if (live && signingIn) {
    return (
      <aside className="panel">
        <div className="seriesbox live-box">
          <SignInFlow />
        </div>
        <TracksideFeed />
      </aside>
    );
  }

  const moneyBox = !live ? (
    <SeriesBox
      config={session.config}
      onChange={session.changeConfig}
      bank={bank}
      locked={session.locked}
      note={session.note}
      offer={session.offer}
    />
  ) : inRoom ? (
    <LobbyBox />
  ) : (
    <LivePanel config={session.config} onChange={session.changeConfig} />
  );

  if (live && inRoom && afterRace) {
    return (
      <aside className="panel">
        <LobbyBox />
        <TracksideFeed />
      </aside>
    );
  }

  return (
    <aside className="panel">
      <p className="panel-title">{live ? "RACE CLUB · LIVE" : "RACE CLUB"}</p>
      {/* In a room the settings are the room's: locked here (your car is picked in the lobby). */}
      <RacePanel config={session.config} onChange={session.changeConfig} locked={session.locked || inRoom} />
      {moneyBox}
      {!live && (
        <div className="matchups">
          {you && <p className="matchup you">07 / {carLine(you.driver.car)} · T{TIER_NUMBER[you.driver.car.tier]}</p>}
          {rival && <p className="matchup rival">21 / {carLine(rival.driver.car)}</p>}
        </div>
      )}
      <TracksideFeed />
    </aside>
  );
};