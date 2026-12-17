import { isSeriesOver, wonSeries, type Format, type Series } from "@redline/shared";
import type { Bank } from "../game/bank/bank";
import { roundedPayout } from "../game/payoutText";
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
  readonly offer: number | null; // estimated payout for these picks; null for practice
};

// The payout stat: exact once a series locks it, "APPROX" while it's an estimate, nothing for practice.
const payoutStat = (running: Series | null, offer: number | null): { label: string; value: string } => {
  if (running) return { label: "PAYOUT", value: `${running.payout} CR` };
  if (offer === null) return { label: "PAYOUT", value: "—" };
  return { label: "APPROX PAYOUT", value: `${roundedPayout(offer)} CR` }; // an estimate until you enter
};

export const SeriesBox = ({ config, onChange, bank, locked, note, offer }: SeriesBoxProps) => {
  const running = bank.series && !isSeriesOver(bank.series) ? bank.series : null;
  const practice = config.format === "practice";
  const entry = running?.entry ?? (practice ? 0 : config.entry);
  const payout = payoutStat(running, offer);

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
          <small>{payout.label}</small>
          <b className="pot">{payout.value}</b>
        </div>
      </div>

      <p className="seriesnote">{note ?? seriesNote(config.format, bank.series)}</p>
    </div>
  );
};