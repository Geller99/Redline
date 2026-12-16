import { useState } from "react";
import { ClubPanel } from "./components/ClubPanel";
import { Garage } from "./components/Garage";
import { RaceCanvas } from "./components/RaceCanvas";
import { ShellHeader } from "./components/ShellHeader";
import { useLocalBank } from "./hooks/useLocalBank";
import { useRaceSession } from "./hooks/useRaceSession";

// Layout only. The wallet lives in the bank, the race in the session; App just places the pieces.
export const App = () => {
  const bank = useLocalBank();
  const session = useRaceSession(bank);
  const [muted, setMuted] = useState(false);

  return (
    <main className={session.phase === "racing" ? "shell racing" : "shell"}>
      <ShellHeader muted={muted} onToggleSound={() => setMuted((m) => !m)} />

      <ClubPanel session={session} bank={bank} />

      <section className="stage">
        <RaceCanvas
          setup={session.setup}
          playerIndex={0}
          started={session.phase !== "line"}
          lineCue={session.lineCue}
          tag={session.tag}
          muted={muted}
          onStartRequest={session.start}
          onFinish={session.finish}
          onAbort={session.abort}
        />
      </section>

      <aside className="panel">
        <Garage
          bank={bank}
          carId={session.config.carId}
          condition={session.condition}
          lastWear={session.lastWear}
          busy={session.phase === "racing"}
        />
        <p className="panel-title">RACE REPORT</p>
      </aside>
    </main>
  );
};