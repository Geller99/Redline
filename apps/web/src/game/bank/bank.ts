import type { Difficulty, Garage, Series, SeriesFormat, Service, Wear } from "@redline/shared";

export type Settlement = {
  readonly payout: number; // what this race paid: the series payout if it won the series, else 0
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
  readonly dailyDay: string | null; // the last UTC day you claimed the daily, e.g. "2026-12-16"
  readonly enterSeries: (
    format: SeriesFormat, entry: number, difficulty: Difficulty, rivalCarId: string,
  ) => Promise<boolean>;
  readonly settleRace: (carId: string, won: boolean, wear: Wear, finishM: number) => Promise<Settlement>;
  readonly addWear: (carId: string, wear: Wear, finishM: number) => Promise<void>;
  readonly repair: (carId: string, service: Service) => Promise<boolean>; // false if the shop refused
  readonly forfeitSeries: () => Promise<void>; // walk out of the running series; the entry stays lost
  readonly claimDaily: (day: string, accuracy: number, won: boolean) => Promise<number>; // CR paid; 0 if already claimed
};