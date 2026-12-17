import { useState } from "react";
import { ClubPanel } from "./components/ClubPanel";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { DailyButton } from "./components/DailyButton";
import { LiveToggle } from "./components/LiveToggle";
import { PhoneHeader } from "./components/PhoneHeader";
import { PhoneSheets } from "./components/PhoneSheets";
import { RaceCanvas } from "./components/RaceCanvas";
import { RightPanel } from "./components/RightPanel";
import { ShellHeader } from "./components/ShellHeader";
import { SoundButton } from "./components/SoundButton";
import { useLocalBank } from "./hooks/useLocalBank";
import { useElementHeight } from "./hooks/useElementHeight";
import { usePhoneLayout } from "./hooks/usePhoneLayout";
import { useRaceSession } from "./hooks/useRaceSession";

// Layout only. Desktop: three columns. Phone: header, the track, and a sheet over its bottom.
// The track sits in the same spot either way, so crossing the breakpoint never restarts a race.
export const App = () => {
  const bank = useLocalBank();
  const session = useRaceSession(bank);
  const phone = usePhoneLayout();
  const [muted, setMuted] = useState(false);
  const [sheetRef, sheetPx] = useElementHeight();
  const racing = session.phase === "racing";
  const toggleSound = () => setMuted((m) => !m);

  return (
    <main className={racing ? "shell racing" : "shell"}>
      {phone ? (
        <PhoneHeader bank={bank} racing={racing} onReset={session.requestReset}>
          <DailyButton
            done={session.dailyDone}
            active={session.daily !== null}
            disabled={!session.canEnterDaily}
            onClick={session.enterDaily}
          />
          <LiveToggle />
          <SoundButton muted={muted} onToggle={toggleSound} />
        </PhoneHeader>
      ) : (
        <ShellHeader muted={muted} onToggleSound={toggleSound} onReset={session.requestReset}>
          <LiveToggle />
        </ShellHeader>
      )}

      {!phone && <ClubPanel session={session} bank={bank} />}

      <section className="stage">
        <RaceCanvas
          setup={session.setup}
          playerIndex={0}
          started={session.phase !== "line"}
          lineCue={session.lineCue}
          tag={session.tag}
          muted={muted}
          liveGarage={session.daily === null} // the daily races another car: the garage panel stays still
          coveredPx={phone ? sheetPx : 0}
          onStartRequest={session.start}
          onFinish={session.finish}
          onResetRequest={session.requestReset}
          abortSignal={session.abortSignal}
          onAbort={session.abort}
        />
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