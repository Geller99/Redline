type DailyButtonProps = {
  readonly done: boolean; // today's reward is claimed
  readonly active: boolean; // the daily is the race on the line
  readonly disabled: boolean; // mid-race or mid-series
  readonly onClick: () => void;
};

// Phone header: one tap puts today's daily on the line. No details; the pit sheet shows the matchup.
export const DailyButton = ({ done, active, disabled, onClick }: DailyButtonProps) => (
  <button
    type="button"
    className={active ? "daily-button active" : "daily-button"}
    disabled={done || disabled}
    onClick={onClick}
  >
    {done ? "DAILY ✓" : "DAILY"}
  </button>
);