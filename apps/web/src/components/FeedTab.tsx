import { Fragment, useEffect, useState } from "react";
import { STRIP_LINE_AFTER, FEED_ROWS, FOR_YOU_SHOWN } from "@redline/shared";
import { liveErrorText } from "../game/liveText";
import type { RaceConfig } from "../game/races";
import { onlineText, racesNowText } from "../game/socialText";
import { useAccount } from "../hooks/useAccount";
import { useBest } from "../hooks/useBest";
import { useFeed, useFeedPolling } from "../hooks/useFeed";
import { useLiveRoom } from "../hooks/useLiveRoom";
import { usePresence } from "../hooks/usePresence";
import { useReplay } from "../hooks/useReplay";
import { useTabs } from "../hooks/useTabs";
import { useTicker } from "../hooks/useTicker";
import { FeedRow } from "./FeedRow";
import { ForYouRow } from "./ForYouRow";
import "../styles/tabs.css";
import "../styles/feed.css";

type FeedTabProps = {
  readonly config: RaceConfig; // JOIN brings your RACE-tab car (or the first one from the room's tier)
};

// FEED (TabInbox, BestFeed): FOR YOU first (live, from your hub: challenges, then tries at your best link), then ON THE STRIP (reloaded every 20 s)
// with "412 RACES ON THE STRIP RIGHT NOW" under the second line. On desktop Trackside hides on this tab.
export const FeedTab = ({ config }: FeedTabProps) => {
  useFeedPolling();
  const feed = useFeed((s) => s.feed);
  const failed = useFeed((s) => s.failed);
  const forYou = usePresence((s) => s.forYou);
  const joinByCode = useLiveRoom((s) => s.joinByCode);
  const connecting = useLiveRoom((s) => s.status === "connecting");
  const joinError = useLiveRoom((s) => (s.status === "ended" ? s.error : null));
  const [joined, setJoined] = useState(false); // you tapped JOIN: a door error now belongs here
  const now = useTicker(true, 1000); // challenge countdowns and "2m ago"
  const markFeedSeen = useTabs((s) => s.markFeedSeen);
  const myName = useAccount((s) => s.me?.name ?? null);

  // You're looking at FOR YOU: every beat in it now counts as seen (the badge drops them).
  useEffect(() => markFeedSeen(), [forYou, markFeedSeen]);

  // JOIN: straight into their room. Once you're in, the lobby replaces the tabs.
  const join = (code: string) => {
    setJoined(true);
    void joinByCode(code, config.carId);
  };

  // Ten rows in all: your FOR YOU lines first (up to five), then the strip fills the rest.
  const forYouShown = forYou.slice(0, FOR_YOU_SHOWN);
  const strip = (feed?.strip ?? []).slice(0, FEED_ROWS - forYouShown.length);
  const racesNow = feed && feed.racesNow > 0 ? <p className="races-now">{racesNowText(feed.racesNow)}</p> : null;
  const lineAfter = Math.min(STRIP_LINE_AFTER, strip.length) - 1; // under the 2nd line (or the last, if fewer)

  return (
    <>
      <div className="sheet-head">
        <span>FOR YOU</span>
        {feed && <span className="feed-online">{onlineText(feed.online)}</span>}
      </div>
      <div className="tab-list">
      {forYouShown.map((item) => (
        <ForYouRow
          key={item.kind === "challenge" ? `c-${item.challenge.fromId}` : `b-${item.notice.id}`}
          item={item}
          now={now}
          disabled={connecting}
          onJoin={join}
          onBeatBest={(name) => void useBest.getState().open(name, config.carId)}
          onReplay={(id) => void useReplay.getState().open("best", id)}
        />
      ))}
      {joined && joinError && <p className="acc-error">{liveErrorText(joinError)}</p>}

      <div className="sheet-head strip-head">
        <span>ON THE STRIP</span>
      </div>
      {/* Empty stays empty: no filler lines. Only a failed load says so. */}
      {!feed && failed && <p className="social-empty">Couldn't load the strip. Retrying…</p>}
      {/* Nothing on the strip yet: just you, logged in */}
      {feed && strip.length === 0 && myName && (
        <div className="social-row strip-row quiet">
          <span><b>{myName} logged in</b><small>NOW</small></span>
        </div>
      )}
      {strip.map((event, i) => (
        <Fragment key={event.id}>
          <FeedRow event={event} now={now} onReplay={(id) => void useReplay.getState().open("races", id)} />
          {i === lineAfter && racesNow}
        </Fragment>
      ))}
      {feed && strip.length === 0 && racesNow}
      </div>
    </>
  );
};
