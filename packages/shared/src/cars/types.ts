// packages/shared/src/cars/types.ts

export type Drivetrain = "RWD" | "AWD" | "FWD";
export type TransmissionKind = "manual" | "dct" | "automatic";
export type Tier = "street" | "sport" | "elite";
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
  readonly look: {
    readonly color: string;
    readonly bodyStyle: BodyStyle;
  };
};