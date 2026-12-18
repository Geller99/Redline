import { useState } from "react";
import { ClubPanel } from "./components/ClubPanel";
import { ConfirmDialog } from "./components/ConfirmDialog";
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
import { useElementHeight } from "./hooks/useElementHeight";
import { useJoinLink } from "./hooks/useJoinLink";
import { useLocalBank } from "./hooks/useLocalBank";
import { usePhoneLayout } from "./hooks/usePhoneLayout";
import { usePresenceSocket } from "./hooks/usePresence";
import { useRaceSession } from "./hooks/useRaceSession";
import { useStageProps } from "./hooks/useStageProps";

// Layout only. Desktop: three columns. Phone: header, the track, and a sheet over its bottom.
// The track sits in the same spot either way, so crossing the breakpoint never restarts a race.
export const App = () => {
  const bank = useLocalBank();
  const session = useRaceSession(bank);
  const stage = useStageProps(session); // offline or live: what the race canvas gets
  const phone = usePhoneLayout();
  const [muted, setMuted] = useState(false);
  const [sheetRef, sheetPx] = useElementHeight();
  const toggleSound = () => setMuted((m) => !m);
  useJoinLink(); // /j/CODE opens the join dialog
  usePresenceSocket(); // signed in: your hub socket (online status, FOR YOU)

  return (
    <main className={stage.racing ? "shell racing" : "shell"}>
      {phone ? (
        <PhoneHeader bank={bank} racing={stage.racing} onReset={session.requestReset}>
          <DailyButton
            done={session.dailyDone}
            active={session.daily !== null}
            disabled={!session.canEnterDaily}
            onClick={session.enterDaily}
          />
          <LiveToggle disabled={session.locked} />
          <SoundButton muted={muted} onToggle={toggleSound} />
        </PhoneHeader>
      ) : (
        <ShellHeader muted={muted} onToggleSound={toggleSound} onReset={session.requestReset}>
          <LiveToggle disabled={session.locked} />
        </ShellHeader>
      )}

      {!phone && <ClubPanel session={session} bank={bank} />}

      <section className="stage">
        <RaceCanvas {...stage.canvas} muted={muted} coveredPx={phone ? sheetPx : 0} />
        <LiveBanner />
        {/* the live dialogs sit over the track only, like the prototype (a bottom sheet on phones) */}
        <PrivateMatchDialog config={session.config} />
        <LeaveDialog />
      </section>

      {!phone && <RightPanel session={session} bank={bank} />}
      {phone && <PhoneSheets session={session} bank={bank} slotRef={sheetRef} />}

      <ConfirmDialog
        open={session.confirmingForfeit}
        title="Forfeit this series?"
        body="You go back to the line and the series counts as lost. Your entry is not returned."
        confirmLabel="FORFEIT"
        cancelLabel="KEEP RACING"
        onConfirm={session.confirmForfeit}
        onCancel={session.cancelForfeit}
      />
    </main>
  );
};