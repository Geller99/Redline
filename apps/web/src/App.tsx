import { useState } from "react";
import { ClubPanel } from "./components/ClubPanel";
import { DailyButton } from "./components/DailyButton";
import { LeaveDialog } from "./components/LeaveDialog";
import { LiveBanner } from "./components/LiveBanner";
import { LiveToggle } from "./components/LiveToggle";
import { PhoneHeader } from "./components/PhoneHeader";
import { PhoneSheets } from "./components/PhoneSheets";
import { PrivateMatchDialog } from "./components/PrivateMatchDialog";
import { RaceCanvas } from "./components/RaceCanvas";
import { RightPanel } from "./components/RightPanel";
import { ShellHeader } from "./components/ShellHeader";
import { SoundButton } from "./components/SoundButton";
import { StagePill } from "./components/StagePill";
import { useBestLink } from "./hooks/useBestLink";
import { useElementHeight } from "./hooks/useElementHeight";
import { useProfileLink } from "./hooks/useProfileLink";
import { useJoinLink } from "./hooks/useJoinLink";
import { useLiveResume } from "./hooks/useLiveResume";
import { useLocalBank } from "./hooks/useLocalBank";
import { usePhoneLayout } from "./hooks/usePhoneLayout";
import { usePresenceSocket } from "./hooks/usePresence";
import { useRaceSession } from "./hooks/useRaceSession";
import { useStageProps } from "./hooks/useStageProps";

// Layout only. Desktop: three columns. Phone: header, the track, and a sheet over its bottom.
// The track sits in the same spot either way, so crossing the breakpoint never restarts a race.
// Both headers: logo and balance, then DAILY · LIVE · speaker. There's no ↻: R goes back to the line
// in offline races (RaceCanvas), and the results sheet's PIT does on a phone.
export const App = () => {
  const bank = useLocalBank();
  const session = useRaceSession(bank);
  const stage = useStageProps(session); // offline or live: what the race canvas gets
  const phone = usePhoneLayout();
  const [muted, setMuted] = useState(false);
  const [sheetRef, sheetPx] = useElementHeight();
  const toggleSound = () => setMuted((m) => !m);
  const headerButtons = (
    <>
      <DailyButton
        done={session.dailyDone}
        active={session.daily !== null}
        disabled={!session.canEnterDaily}
        onClick={session.enterDaily}
      />
      <LiveToggle disabled={session.locked} />
      <SoundButton muted={muted} onToggle={toggleSound} />
    </>
  );
  useLiveResume(); // LIVE was on last time: back on, signed in, after a refresh
  useJoinLink(); // /j/CODE opens the join dialog
  useProfileLink(); // /p/name opens that driver's profile
  useBestLink(); // /bmr/name puts their best on the line
  usePresenceSocket(); // signed in: your hub socket (online status, FOR YOU)

  return (
    <main className={stage.racing ? "shell racing" : "shell"}>
      {phone ? <PhoneHeader bank={bank}>{headerButtons}</PhoneHeader> : <ShellHeader bank={bank}>{headerButtons}</ShellHeader>}

      {!phone && <ClubPanel session={session} bank={bank} />}

      <section className="stage">
        <RaceCanvas {...stage.canvas} muted={muted} coveredPx={phone ? sheetPx : 0} />
        <StagePill text={stage.pill} />
        <LiveBanner />
        {/* the live dialogs sit over the track only, like the prototype (a bottom sheet on phones) */}
        <PrivateMatchDialog config={session.config} />
        <LeaveDialog />
      </section>

      {!phone && <RightPanel session={session} bank={bank} />}
      {phone && <PhoneSheets session={session} bank={bank} slotRef={sheetRef} />}
    </main>
  );
};