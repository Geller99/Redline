import { useEffect } from "react";
import { seenAgo } from "@redline/shared";
import { mmss } from "../game/liveText";
import type { RaceConfig } from "../game/races";
import { beatBestLabel, challengeErrorText, challengeTerms, headToHeadText, slipTime } from "../game/socialText";
import { useBest } from "../hooks/useBest";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { useProfile } from "../hooks/useProfile";
import { TABS } from "../hooks/useTabs";
import { useTicker } from "../hooks/useTicker";
import { ProfileCard } from "./ProfileCard";
import "../styles/tabs.css";
import "../styles/profile.css";

type DriverProfileProps = {
  readonly config: RaceConfig; // your RACE-tab picks: the terms a challenge goes out on
};

// Someone else's profile, in place of the tabs. Online (PfOnline): the terms, CHALLENGE and BEAT JAY'S BEST.
// Challenge sent (PfSent): waiting, the timer, CANCEL. Offline (PfOffline): "Seen 2h ago" and BEAT JAY'S BEST · 6.380.
// BEAT … BEST races their best link (BestEntryMe). Greyed out while they have no live ¼ mile time.
export const DriverProfile = ({ config }: DriverProfileProps) => {
  const viewing = useProfile((s) => s.viewing);
  const them = useProfile((s) => s.them);
  const sent = useProfile((s) => s.sent);
  const busy = useProfile((s) => s.busy);
  const error = useProfile((s) => s.error);
  const close = useProfile((s) => s.close);
  const toggleFollow = useProfile((s) => s.toggleFollow);
  const challenge = useProfile((s) => s.challenge);
  const cancel = useProfile((s) => s.cancel);
  const expire = useProfile((s) => s.expire);
  const wallet = useLiveRoom((s) => s.wallet);
  const now = useTicker(sent !== null, 250); // the 0:52 timer ticks only while a challenge waits
  const left = sent ? sent.expiresAt - now : 0;

  // 0:00: the hub will say so too; whichever comes first closes the room.
  useEffect(() => {
    if (sent && left <= 0) expire();
  }, [sent, left, expire]);

  if (!viewing) return null;
  const backLabel = `← ${TABS.find((t) => t.id === viewing.back)?.label ?? "BACK"}`;

  const head = (
    <div className="sheet-head tight">
      <button type="button" className="sheet-toggle" onClick={close}>{backLabel}</button>
      {them && (
        <span className="pf-status">
          {them.presence.online ? <span className="pf-on">● ONLINE</span> : <span className="pf-seen">{seenAgo(them.presence.lastSeen, Date.now())}</span>}
          <button type="button" className="pf-follow" onClick={() => void toggleFollow()}>
            {them.following ? "FOLLOWING ✓" : "+ FOLLOW"}
          </button>
        </span>
      )}
    </div>
  );

  if (!them) {
    return (
      <>
        {head}
        <p className="social-empty">Loading…</p>
      </>
    );
  }

  const short = wallet !== null && wallet < config.entry; // can't cover the stake
  const beatBest = beatBestLabel(them.name);
  const noBest = them.stats.bestQuarterS === null;
  const raceBest = () => void useBest.getState().open(them.name, config.carId);

  return (
    <>
      {head}
      <ProfileCard profile={them} />
      {them.headToHead && (
        <div className="pf-h2h">
          <span>YOU VS {them.name.toUpperCase()}</span>
          <b>{headToHeadText(them.headToHead)}</b>
        </div>
      )}

      {sent ? (
        <>
          <div className="pf-wait">
            <i />
            Challenge sent · waiting for {them.name}
            <span>{mmss(left)}</span>
          </div>
          <div className="pf-actions">
            <button type="button" className="pf-ghost quiet" onClick={() => void cancel()}>CANCEL</button>
          </div>
        </>
      ) : them.presence.online ? (
        <>
          <p className="pf-terms">{challengeTerms(config.distanceM, config.difficulty, config.entry)}</p>
          <div className="pf-actions">
            <button type="button" className="pf-go" disabled={busy || short} onClick={() => void challenge({ finishM: config.distanceM, difficulty: config.difficulty, stake: config.entry, carId: config.carId })}>
              CHALLENGE
            </button>
            <button type="button" className="pf-ghost" disabled={noBest} onClick={raceBest}>{beatBest}</button>
          </div>
          {short && <p className="acc-error">Not enough live credits for this entry</p>}
          {error && <p className="acc-error">{challengeErrorText(error, them.name)}</p>}
        </>
      ) : (
        <div className="pf-actions">
          <button type="button" className="pf-ghost" disabled={noBest} onClick={raceBest}>
            {them.stats.bestQuarterS === null ? beatBest : `${beatBest} · ${slipTime(them.stats.bestQuarterS)}`}
          </button>
        </div>
      )}
    </>
  );
};
