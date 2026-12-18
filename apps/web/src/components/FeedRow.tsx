import type { FeedDriver, FeedEvent } from "@redline/shared";
import { recordText, stripDetail, stripTone } from "../game/socialText";
import { CrewTag } from "./CrewTag";
import "../styles/tabs.css";
import "../styles/feed.css";

type FeedRowProps = {
  readonly event: FeedEvent;
  readonly now: number;
};

// A name, with the crew tag after it for a house driver. (A render helper, not a component.)
const named = (driver: FeedDriver) => (
  <>
    {driver.name}
    {driver.crew && <CrewTag crew={driver.crew} />}
  </>
);

// One ON THE STRIP line: a coloured edge (green win, gold record, red broke), the headline, when.
// The › is where P6's replay opens; until then the line isn't tappable.
export const FeedRow = ({ event, now }: FeedRowProps) => (
  <div className={`social-row strip-row ${stripTone(event)}`}>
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
  </div>
);
