import type { FeedDriver, FeedEvent } from "@redline/shared";
import { recordText, stripDetail, stripTone } from "../game/socialText";
import { CrewTag } from "./CrewTag";
import "../styles/tabs.css";
import "../styles/feed.css";

type FeedRowProps = {
  readonly event: FeedEvent;
  readonly now: number;
  readonly onReplay: (raceId: string) => void; // a race line: watch it again on the track (FeedEvent)
};

// A name, with the crew tag after it for a house driver. (A render helper, not a component.)
const named = (driver: FeedDriver) => (
  <>
    {driver.name}
    {driver.crew && <CrewTag crew={driver.crew} />}
  </>
);

// One ON THE STRIP line: a coloured edge (green win, gold record, red broke), the headline, when.
// A race or a record is a button: › replays it on the track. A broke line has no race to replay.
export const FeedRow = ({ event, now, onReplay }: FeedRowProps) => {
  const text = (
    <>
      <span>
        <b>
          {event.kind === "broke" ? (
            <>{named(event.driver)} just went broke</>
          ) : event.kind === "record" ? (
            <>{named(event.winner)} {recordText(event.finishM)}</>
          ) : (
            <>{named(event.winner)} beat {named(event.loser)}</>
          )}
        </b>
        <small>{stripDetail(event, now)}</small>
      </span>
      <i>›</i>
    </>
  );
  const className = `social-row strip-row ${stripTone(event)}`;
  if (event.kind === "broke") return <div className={className}>{text}</div>;
  return <button type="button" className={className} onClick={() => onReplay(event.id)}>{text}</button>;
};
