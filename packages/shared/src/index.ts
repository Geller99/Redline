export type {
  BodyStyle,
  CarProfile,
  Drivetrain,
  Tier,
  Transmission,
  TransmissionKind,
} from "./cars/types";
export { roster } from "./cars/roster";

export { createRng } from "./sim/rng";
export { COUNTDOWN_SECONDS, isValidLog, type InputLog, type InputType, type RaceInput } from "./sim/inputs";
export { DIFFICULTIES, type Difficulty, type DifficultyLevel } from "./sim/difficulty";
export { buildGearing, type Gearing } from "./sim/gearing";
export type { CarState, LaunchQuality, LaunchResult, ShiftQuality, ShiftRecord } from "./sim/carState";
export { NOS_DURATION_S, launchRpmAt, type Driver } from "./sim/actions";
export { createAiDriver } from "./sim/ai";
export {
  MAX_RACE_S,
  addInput,
  advanceRace,
  isRaceOver,
  raceResult,
  raceTimeS,
  simulateRace,
  startRace,
  type RaceResult,
  type RaceRun,
  type RaceSetup,
  type Racer,
  type RacerResult,
} from "./sim/race";