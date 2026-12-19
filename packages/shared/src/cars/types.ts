// packages/shared/src/cars/types.ts

import type { Rank } from "../ranks/ranks";

export type Drivetrain = "RWD" | "AWD" | "FWD";
export type TransmissionKind = "manual" | "dct" | "automatic";
export type Tier = "street" | "sport" | "elite" | "kami"; // kami: the top tier, unlocked by rank
export type Induction = "turbo" | "supercharged"; // what the engine breathes through; absent: naturally aspirated
export type BodyStyle = "coupe" | "muscle" | "hatch";

export type Transmission = {
  readonly kind: TransmissionKind;
  readonly gearCount: number;
  readonly shiftTimeSeconds: number;
};

export type CarProfile = {
  readonly id: string;
  readonly displayName: string;
  readonly engineName: string;
  readonly redlineRpm: number;
  readonly revLimiterRpm: number;
  readonly cylinderCount: number;
  readonly soundTimbre: number; // 0 (deep) to 1 (bright)
  readonly drivetrain: Drivetrain;
  readonly transmission: Transmission;
  readonly tier: Tier;
  readonly induction?: Induction; // turbo: spool and blow-off flutter; supercharged: the whine
  readonly unlock?: Rank; // Kami cars: the best rank ever reached that opens them (OUTLAW or WANTED)
  readonly boost?: number; // boosted classics: × the tier's pace, so a 60s legend runs with hypercars
  readonly look: {
    readonly color: string;
    readonly bodyStyle: BodyStyle;
  };
};