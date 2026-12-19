import { useEffect, useState } from "react";
import { agoText, replayLead } from "@redline/shared";
import { replayDriverLine, replayWhen } from "../game/bestText";
import { shareClip, type ShareOutcome } from "../live/share";
import { useClip } from "../hooks/useClip";
import { useReplay } from "../hooks/useReplay";
import { CrewTag } from "./CrewTag";
import "../styles/tabs.css";
import "../styles/profile.css";
import "../styles/live.css";
import "../styles/best.css";

// A feed replay (FeedEvent), in place of the tabs: ← FEED, the distance and when, both drivers with
// + FOLLOW, then ▶ WATCH (from the line again) and SAVE VIDEO. The race itself plays on the track.
export const ReplayBox = () => {
  const status = useReplay((s) => s.status);
  const replay = useReplay((s) => s.replay);
  const { close, watch, toggleFollow } = useReplay.getState();
  const clip = useClip((s) => s.status);
  const blob = useClip((s) => s.blob);
  const ext = useClip((s) => s.ext);
  const [video, setVideo] = useState<ShareOutcome | null>(null);

  // Each WATCH films again: "saved" belongs to the last video.
  useEffect(() => setVideo(null), [clip]);

  const head = (when: string | null) => (
    <div className="sheet-head tight">
      <button type="button" className="sheet-toggle" onClick={close}>← FEED</button>
      {when && <span className="bm-dist">{when}</span>}
    </div>
  );

  if (!replay) {
    return (
      <>
        {head(null)}
        <p className="social-empty">{status === "failed" ? "Couldn't load this replay." : "Loading the replay…"}</p>
      </>
    );
  }

  const lead = replayLead(replay);
  const videoLabel =
    clip === "recording" ? "PREPARING…" : clip === "unsupported" || clip === "none" ? "NO VIDEO HERE" : video === "saved" ? "VIDEO SAVED ✓" : "SAVE VIDEO";

  return (
    <>
      {head(replayWhen(replay, agoText(replay.at, Date.now())))}
      {([0, 1] as const).map((seat) => {
        const d = replay.drivers[seat];
        return (
          <div key={seat} className={`social-row replay-row ${seat === lead ? "won" : "lost"}`}>
            <span>
              <b className="replay-name">
                {d.driver.name}
                {d.driver.crew && <CrewTag crew={d.driver.crew} />}
              </b>
              <small>{replayDriverLine(replay, seat, seat === lead && d.timeS !== null)}</small>
            </span>
            {d.following !== null && (
              <button type="button" className="pf-follow" onClick={() => void toggleFollow(seat)}>
                {d.following ? "FOLLOWING ✓" : "+ FOLLOW"}
              </button>
            )}
          </div>
        );
      })}
      <div className="lr-pair bm-actions">
        <button type="button" className="live-cta compact" onClick={watch}>▶ WATCH</button>
        <button
          type="button"
          className="live-cta compact ghost"
          disabled={clip !== "ready" || !blob}
          onClick={() => blob && void shareClip(blob, ext, `replay-${replay.id}`).then(setVideo)}
        >
          {videoLabel}
        </button>
      </div>
    </>
  );
};
