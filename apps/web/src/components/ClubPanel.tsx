import { useEffect } from "react";
import type { CarProfile, Tier } from "@redline/shared";
import type { Bank } from "../game/bank/bank";
import { selectSignInStep, useAccount } from "../hooks/useAccount";
import { useBest } from "../hooks/useBest";
import { useCarCheck } from "../hooks/useCarCheck";
import { useMatchmaking } from "../hooks/useMatchmaking";
import { usePrivacy } from "../hooks/usePrivacy";
import { useLiveMode } from "../hooks/useLiveMode";
import { selectInRoom, useLiveRoom } from "../hooks/useLiveRoom";
import { useProfile } from "../hooks/useProfile";
import type { RaceSession } from "../hooks/useRaceSession";
import { useTabs } from "../hooks/useTabs";
import { BestFlow } from "./BestFlow";
import { CarCheck } from "./CarCheck";
import { DriverProfile } from "./DriverProfile";
import { LiveTabs } from "./LiveTabs";
import { LobbyBox } from "./LobbyBox";
import { OpenSearchBox } from "./OpenSearchBox";
import { DeletedBox } from "./DeletedBox";
import { PrivacyTerms } from "./PrivacyTerms";
import { ProfileCard } from "./ProfileCard";
import { RacePanel } from "./RacePanel";
import { SeriesBox } from "./SeriesBox";
import { SignInFlow } from "./SignInFlow";
import { TracksideFeed } from "./TracksideFeed";

type ClubPanelProps = {
  readonly session: RaceSession;
  readonly bank: Bank;
};

const TIER_NUMBER: Record<Tier, number> = { street: 1, sport: 2, elite: 3, kami: 4 };

// A result is up and the room is between races (result, or waiting after the guest left).
const inRoomAfterRace = (hasResult: boolean, phase: string | undefined): boolean =>
  hasResult && (phase === "result" || phase === "waiting");

const carLine = (car: CarProfile): string => `${car.displayName} · ${car.engineName} · ${car.drivetrain}`;

// The desktop left panel. Offline: what you race, for how much, against whom, then Trackside.
// LIVE on, signed out (DeskAccEmail/Code/Name): the sign-in steps, then Trackside.
// LIVE on, signed in: your card on top, then the tabs and the open tab (DeskRace, DeskMe, DeskFeed),
// then Trackside (hidden on FEED). In a room the tabs go: the room card instead (DeskRoomResult).
// Racing someone's best (DeskBestEntry, DeskBestWon), LIVE on or off: its box in the live box, then Trackside.
export const ClubPanel = ({ session, bank }: ClubPanelProps) => {
  const [you, rival] = session.setup.racers;
  const live = useLiveMode((s) => s.live);
  const openDialog = useLiveMode((s) => s.openDialog);
  const inRoom = useLiveRoom(selectInRoom);
  const result = useLiveRoom((s) => s.result);
  const afterRace = useLiveRoom((s) => inRoomAfterRace(s.result !== null, s.room?.phase));
  const signingIn = useAccount(selectSignInStep) !== null;
  const checking = useCarCheck((s) => s.carId !== null);
  const searching = useMatchmaking((s) => s.search !== null);
  const privacy = usePrivacy((s) => s.view);
  const me = useProfile((s) => s.me);
  const viewing = useProfile((s) => s.viewing !== null);
  const challengeWaiting = useProfile((s) => s.sent !== null);
  const loadMe = useProfile((s) => s.loadMe);
  const tab = useTabs((s) => s.tab);
  const racingBest = useBest((s) => s.status !== null);

  // A live race just ended: your card's rank and stats have moved.
  useEffect(() => {
    if (live && result) void loadMe();
  }, [live, result, loadMe]);

  if (racingBest) {
    return (
      <aside className="panel">
        <div className="seriesbox live-box">
          <BestFlow config={session.config} />
        </div>
        <TracksideFeed />
      </aside>
    );
  }

  // Just deleted the account (LIVE is off now): ACCOUNT DELETED in the live box until BACK TO THE GAME.
  if (!live && privacy === "deleted") {
    return (
      <aside className="panel">
        <div className="seriesbox live-box">
          <DeletedBox />
        </div>
        <TracksideFeed />
      </aside>
    );
  }

  if (!live) {
    return (
      <aside className="panel">
        <p className="panel-title">RACE CLUB</p>
        <RacePanel config={session.config} onChange={session.changeConfig} locked={session.locked} />
        <SeriesBox
          config={session.config}
          onChange={session.changeConfig}
          bank={bank}
          locked={session.locked}
          note={session.note}
          offer={session.offer}
        />
        <div className="matchups">
          {you && <p className="matchup you">07 / {carLine(you.driver.car)} · T{TIER_NUMBER[you.driver.car.tier]}</p>}
          {rival && <p className="matchup rival">21 / {carLine(rival.driver.car)}</p>}
        </div>
        <TracksideFeed />
      </aside>
    );
  }

  if (signingIn) {
    return (
      <aside className="panel">
        <div className="seriesbox live-box">
          {privacy === "signin" ? <PrivacyTerms /> : <SignInFlow />}
        </div>
        <TracksideFeed />
      </aside>
    );
  }

  // Your card on top. Someone else's profile shows their card instead, so yours steps aside.
  const card = me && !viewing ? <ProfileCard profile={me} /> : null;

  // Your challenge is out: their profile with the timer, while your room waits for them.
  if (inRoom && challengeWaiting) {
    return (
      <aside className="panel">
        <DriverProfile config={session.config} />
        <TracksideFeed />
      </aside>
    );
  }

  if (inRoom) {
    return (
      <aside className="panel">
        {card}
        {!afterRace && (
          <>
            <p className="panel-title">RACE CLUB · LIVE</p>
            {/* the room's settings: locked here (your car is picked in the lobby) */}
            <RacePanel config={session.config} onChange={session.changeConfig} locked />
          </>
        )}
        <LobbyBox />
        <TracksideFeed />
      </aside>
    );
  }

  // OPEN MATCH searching: the queue card in the left panel, under your card. No tabs meanwhile.
  if (searching) {
    return (
      <aside className="panel">
        {card}
        <OpenSearchBox />
        <TracksideFeed />
      </aside>
    );
  }

  // A worn car: the car check in the live box, the same steps as the phone's drawer. No tabs meanwhile.
  if (checking) {
    return (
      <aside className="panel">
        {card}
        <div className="seriesbox live-box">
          <CarCheck onGo={() => useMatchmaking.getState().afterCheck(openDialog)} />
        </div>
        <TracksideFeed />
      </aside>
    );
  }

  // FEED and RANKINGS: the panel stays put and only their list box scrolls (and only if the window is short).
  const fixed = !viewing && privacy !== "profile" && (tab === "feed" || tab === "rankings");
  return (
    <aside className={fixed ? "panel fixed" : "panel"}>
      {card}
      <LiveTabs session={session} desktop />
      {/* Trackside hides on FEED, and under PRIVACY & TERMS (it scrolls the whole panel) */}
      {(viewing || tab !== "feed") && privacy !== "profile" && <TracksideFeed />}
    </aside>
  );
};
