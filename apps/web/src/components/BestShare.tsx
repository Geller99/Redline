import { useState } from "react";
import { bestPath } from "@redline/shared";
import { copyBestLink, shareBestLink, type ShareOutcome } from "../live/share";
import { useBest } from "../hooks/useBest";
import { BestRunCard } from "./BestRunCard";
import "../styles/live.css";
import "../styles/best.css";

// BEAT MY BEST on the RACE tab (BestShare): your link, your run, SHARE LINK and COPY LINK, in place of the tabs.
// Anyone with the link races this run. No money, no wear, no rank. Every try shows up in your FEED.
export const BestShare = () => {
  const name = useBest((s) => s.sharing);
  const best = useBest((s) => s.shareBest);
  const close = useBest((s) => s.closeShare);
  const [copied, setCopied] = useState<ShareOutcome | null>(null);
  if (!name) return null;
  const path = bestPath(name);

  return (
    <>
      <div className="sheet-head">
        <button type="button" className="sheet-toggle" onClick={close}>← RACE</button>
        <span>BEAT MY BEST</span>
      </div>
      {best ? <BestRunCard best={best} yours /> : <p className="social-empty">Loading your run…</p>}
      <div className="bm-link">
        {location.host}
        {path}
        <small>YOUR LINK</small>
      </div>
      <div className="lr-pair">
        <button type="button" className="live-cta compact" onClick={() => void shareBestLink(path, name)}>SHARE LINK</button>
        <button type="button" className="live-cta compact ghost" onClick={() => void copyBestLink(path).then(setCopied)}>
          {copied === "copied" ? "COPIED ✓" : "COPY LINK"}
        </button>
      </div>
      <p className="bm-note">
        Anyone with the link races this run, account or not. <b>No money, no wear, no rank.</b> Every try shows up in your FEED.
      </p>
    </>
  );
};
