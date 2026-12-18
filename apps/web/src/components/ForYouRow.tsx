import type { ForYouItem } from "@redline/shared";
import { challengeDetail } from "../game/socialText";
import "../styles/tabs.css";
import "../styles/feed.css";

type ForYouRowProps = {
  readonly item: ForYouItem;
  readonly now: number; // ticks, so the "0:48 left" counts down
  readonly disabled: boolean; // a JOIN is already on its way
  readonly onJoin: (code: string) => void;
};

// FOR YOU: "Jay challenged you · ¼ mile · Sport · 50 CR · 0:48 left · JOIN". Red-edged: it's waiting on you.
// (P6 adds "Kay beat your best · BEAT KAY'S BEST".)
export const ForYouRow = ({ item, now, disabled, onJoin }: ForYouRowProps) => {
  const { challenge } = item;
  return (
    <div className="social-row for-you">
      <span>
        <b>{challenge.fromName} challenged you</b>
        <small>{challengeDetail(challenge, now)}</small>
      </span>
      <button type="button" className="fy-join" disabled={disabled} onClick={() => onJoin(challenge.code)}>JOIN</button>
    </div>
  );
};
