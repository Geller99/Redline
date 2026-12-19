import type { RaceSession } from "../hooks/useRaceSession";
import { selectSignInStep, useAccount } from "../hooks/useAccount";
import { useCarCheck } from "../hooks/useCarCheck";
import { useLiveMode } from "../hooks/useLiveMode";
import { useMatchmaking } from "../hooks/useMatchmaking";
import { selectInRoom, useLiveRoom } from "../hooks/useLiveRoom";
import { usePrivacy } from "../hooks/usePrivacy";
import { useProfile } from "../hooks/useProfile";
import { BottomSheet } from "./BottomSheet";
import { CarCheck } from "./CarCheck";
import { DriverProfile } from "./DriverProfile";
import { LiveTabs } from "./LiveTabs";
import { LobbyBox } from "./LobbyBox";
import { OpenSearchBox } from "./OpenSearchBox";
import { PrivacyTerms } from "./PrivacyTerms";
import { SignInFlow } from "./SignInFlow";
import "../styles/live.css";

type LiveSheetProps = {
  readonly session: RaceSession;
};

const noop = () => {};

// Phone, LIVE on: one drawer holds every flow and swaps its contents in place.
// Signed out: the sign-in steps. No room: the tabs (RACE · FEED · PROFILE · RANKINGS), or someone's profile.
// A worn car: the car check first. A challenge you sent: their profile with the timer while you wait in your room.
// In a room: the room card, no tabs (after a race it brings its own head). Racing: out of the way.
export const LiveSheet = ({ session }: LiveSheetProps) => {
  const inRoom = useLiveRoom(selectInRoom);
  const racing = useLiveRoom((s) => s.room?.phase === "racing");
  const afterRace = useLiveRoom((s) => s.result !== null && (s.room?.phase === "result" || s.room?.phase === "waiting"));
  const checking = useCarCheck((s) => s.carId !== null);
  const challengeWaiting = useProfile((s) => s.sent !== null);
  const openDialog = useLiveMode((s) => s.openDialog);
  const signInStep = useAccount(selectSignInStep);
  const searching = useMatchmaking((s) => s.search !== null);
  const termsFromSignIn = usePrivacy((s) => s.view === "signin");

  if (racing) return null;

  // Not signed in yet (or no driver name): the steps bring their own head, so the sheet has none.
  if (signInStep) {
    return (
      <BottomSheet expanded={false} onToggle={noop}>
        {termsFromSignIn ? <PrivacyTerms /> : <SignInFlow />}
      </BottomSheet>
    );
  }

  // Your challenge is out (PfSent): their profile, the timer and CANCEL, while your room waits for them.
  if (inRoom && challengeWaiting) {
    return (
      <BottomSheet expanded={false} onToggle={noop}>
        <DriverProfile config={session.config} />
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

  // OPEN MATCH searching (OpenSearch): the queue card, no tabs, until a room opens.
  if (searching) {
    return (
      <BottomSheet expanded={false} onToggle={noop}>
        <OpenSearchBox />
      </BottomSheet>
    );
  }

  // The car check swaps the drawer's contents in place: no dialog, no tabs. It brings its own head.
  // After it: the private match dialog, or the open search it was holding up.
  if (checking) {
    return (
      <BottomSheet expanded={false} onToggle={noop}>
        <CarCheck onGo={() => useMatchmaking.getState().afterCheck(openDialog)} />
      </BottomSheet>
    );
  }

  return (
    <BottomSheet expanded={false} onToggle={noop}>
      <LiveTabs session={session} desktop={false} />
    </BottomSheet>
  );
};
