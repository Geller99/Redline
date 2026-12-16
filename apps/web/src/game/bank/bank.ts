import type { Garage, Part, Series, SeriesFormat, Wear } from "@redline/shared";

export type Settlement = {
  readonly payout: number; // the pot if this race won the series, else 0
  readonly series: Series | null;
  readonly refunded: boolean; // went broke and got the club's stake
};

// What any wallet can do. The UI only talks to this, never to storage or a server directly.
// Offline: useLocalBank (browser storage). Live, in v2: a server-backed bank with the same shape.
export type Bank = {
  readonly source: "local" | "live";
  readonly credits: number;
  readonly garage: Garage;
  readonly series: Series | null; // the running series, or the last one finished
  readonly enterSeries: (format: SeriesFormat, entry: number, rivalCarId: string) => Promise<boolean>;
  readonly settleRace: (carId: string, won: boolean, wear: Wear, finishM: number) => Promise<Settlement>;
  readonly addWear: (carId: string, wear: Wear, finishM: number) => Promise<void>;
  readonly repair: (carId: string, part: Part) => Promise<boolean>;
};