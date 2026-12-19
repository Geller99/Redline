import type { BestNotice, Challenge, ForYouItem } from "@redline/shared";
import { noticeDetail } from "../game/bestText";
import { beatBestLabel, challengeDetail } from "../game/socialText";
import "../styles/tabs.css";
import "../styles/feed.css";
import "../styles/best.css";

type ForYouRowProps = {
  readonly item: ForYouItem;
  readonly now: number; // ticks, so the "0:48 left" counts down
  readonly disabled: boolean; // a JOIN is already on its way
  readonly onJoin: (code: string) => void;
  readonly onBeatBest: (name: string) => void; // BEAT KAY'S BEST: race her best link
  readonly onReplay: (runId: string) => void; // ▶ REPLAY / a miss's ›: watch the try
};

// "Jay challenged you · ¼ mile · Sport · 50 CR · 0:48 left · JOIN". Red-edged: it's waiting on you.
const ChallengeRow = ({ challenge, now, disabled, onJoin }: { challenge: Challenge } & Pick<ForYouRowProps, "now" | "disabled" | "onJoin">) => (
  <div className="social-row for-you">
    <span>
      <b>{challenge.fromName} challenged you</b>
      <small>{challengeDetail(challenge, now)}</small>
    </span>
    <button type="button" className="fy-join" disabled={disabled} onClick={() => onJoin(challenge.code)}>JOIN</button>
  </div>
);

// A try at your best link (BestFeed). Beaten by a driver: BEAT KAY'S BEST. Beaten by a guest (no best of
// their own): ▶ REPLAY. Missed: a quieter row that opens the replay, and doesn't count on the badge.
const NoticeRow = ({ notice, onBeatBest, onReplay }: { notice: BestNotice } & Pick<ForYouRowProps, "onBeatBest" | "onReplay">) => {
  const name = (
    <>
      {notice.fromName}
      {notice.fromId === null && <i className="guest-tag">GUEST</i>}
    </>
  );
  if (!notice.beat) {
    return (
      <button type="button" className="social-row miss" onClick={() => onReplay(notice.id)}>
        <span>
          <b>{name} missed your best</b>
          <small>{noticeDetail(notice)}</small>
        </span>
        <i>›</i>
      </button>
    );
  }
  return (
    <div className="social-row for-you">
      <span>
        <b>{name} beat your best</b>
        <small>{noticeDetail(notice)}</small>
      </span>
      {notice.fromId ? (
        <button type="button" className="fy-best" onClick={() => onBeatBest(notice.fromName)}>{beatBestLabel(notice.fromName)}</button>
      ) : (
        <button type="button" className="fy-best" onClick={() => onReplay(notice.id)}>▶ REPLAY</button>
      )}
    </div>
  );
};

// One FOR YOU line: a challenge, or a try at your best link.
export const ForYouRow = ({ item, ...props }: ForYouRowProps) =>
  item.kind === "challenge" ? <ChallengeRow challenge={item.challenge} {...props} /> : <NoticeRow notice={item.notice} {...props} />;
