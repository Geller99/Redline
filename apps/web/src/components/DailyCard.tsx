import type { DailyMatchup } from "@redline/shared";
import { carById } from "../game/races";
import "../styles/card.css";
import "../styles/dailyCard.css";

type DailyCardProps = {
  readonly matchup: DailyMatchup; // today's cars
  readonly done: boolean; // today's reward is claimed
  readonly active: boolean; // the daily is the race on the line
  readonly disabled: boolean; // mid-race or mid-series
  readonly onEnter: () => void;
};

const buttonLabel = (done: boolean, active: boolean): string =>
  done ? "CLAIMED · BACK TOMORROW" : active ? "ON THE LINE · TAP THE TRACK" : "ENTER DAILY";

// V19's daily card: today's matchup and one button. Greyed once claimed, until tomorrow (UTC).
export const DailyCard = ({ matchup, done, active, disabled, onEnter }: DailyCardProps) => (
  <section className="card daily-card">
    <div className="card-head">
      <span>DAILY CHALLENGE</span>
      <span className="tag">{done ? "CLAIMED" : "OPEN"}</span>
    </div>
    <b className="matchup-line">
      {carById(matchup.carId).displayName} vs {carById(matchup.rivalCarId).displayName}
    </b>
    <p className="minor">¼ mile · Sport · {matchup.day} UTC</p>
    <button type="button" className="daily-enter" disabled={done || disabled || active} onClick={onEnter}>
      {buttonLabel(done, active)}
    </button>
  </section>
);