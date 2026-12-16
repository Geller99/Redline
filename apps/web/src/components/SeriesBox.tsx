import type { ChangeEvent } from "react";
import { ENTRY_FEES, isSeriesOver, payoutFor, wonSeries, type Format, type Series } from "@redline/shared";
import type { Bank } from "../game/bank/bank";
import { FORMAT_LABELS, type RaceConfig } from "../game/races";

const FORMATS: readonly Format[] = ["practice", "bestOf1", "bestOf3"];

// The line under the wallet: what this format means, or where the series stands.
const seriesNote = (format: Format, series: Series | null): string => {
  if (format === "practice") return "Free practice";
  if (series && !isSeriesOver(series)) return `Race ${series.wins + series.losses + 1} · ${series.wins}–${series.losses}`;
  if (series) return `${wonSeries(series) ? "SERIES WON" : "SERIES LOST"} · ${series.wins}–${series.losses}`;
  return format === "bestOf1" ? "Win the race to collect" : "First to 2 wins collects";
};

type SeriesBoxProps = {
  readonly config: RaceConfig;
  readonly onChange: (next: RaceConfig) => void;
  readonly bank: Bank;
  readonly locked: boolean; // mid-series or mid-race: no changing the stakes
  readonly note: string | null; // the last payout or refund, if any
};

export const SeriesBox = ({ config, onChange, bank, locked, note }: SeriesBoxProps) => {
  const running = bank.series && !isSeriesOver(bank.series) ? bank.series : null;
  const practice = config.format === "practice";
  const entry = running?.entry ?? (practice ? 0 : config.entry);
  // A running series keeps the payout it was entered at; otherwise show what this pick would pay.
  const payout = running?.payout ?? (practice ? 0 : payoutFor(config.entry, config.difficulty));

  const pick = (event: ChangeEvent<HTMLSelectElement>, next: RaceConfig) => {
    event.currentTarget.blur();
    onChange(next);
  };

  return (
    <div className="seriesbox">
      <div className="seriesrow">
        <label>
          FORMAT
          <select
            value={config.format}
            disabled={locked}
            onChange={(e) => pick(e, { ...config, format: e.currentTarget.value as Format })}
          >
            {FORMATS.map((f) => (
              <option key={f} value={f}>{FORMAT_LABELS[f]}</option>
            ))}
          </select>
        </label>
        <label>
          ENTRY
          <select
            value={config.entry}
            disabled={locked || config.format === "practice"}
            onChange={(e) => pick(e, { ...config, entry: Number(e.currentTarget.value) })}
          >
            {ENTRY_FEES.map((fee) => (
              <option key={fee} value={fee}>{fee} CR</option>
            ))}
          </select>
        </label>
      </div>

      <div className="seriesstats">
        <div>
          <small>WALLET · {bank.source === "local" ? "LOCAL" : "LIVE"}</small>
          <b>{bank.credits.toLocaleString()}</b>
        </div>
        <div>
          <small>WAGERED</small>
          <b>{entry} CR</b>
        </div>
        <div>
          <small>PAYOUT</small>
          <b className="pot">{payout} CR</b>
        </div>
      </div>

      <p className="seriesnote">{note ?? seriesNote(config.format, bank.series)}</p>
    </div>
  );
};