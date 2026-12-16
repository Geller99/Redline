import { isSeriesOver, payoutFor, wonSeries, type Format, type Series } from "@redline/shared";
import type { Bank } from "../game/bank/bank";
import type { RaceConfig } from "../game/races";
import { EntrySelect } from "./pickers/EntrySelect";
import { FormatSelect } from "./pickers/FormatSelect";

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

  return (
    <div className="seriesbox">
      <div className="seriesrow">
        <label>
          FORMAT
          <FormatSelect config={config} onChange={onChange} disabled={locked} />
        </label>
        <label>
          ENTRY
          <EntrySelect config={config} onChange={onChange} disabled={locked} />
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