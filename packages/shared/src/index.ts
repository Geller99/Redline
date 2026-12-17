export type { BodyStyle, CarProfile, Drivetrain, Tier, Transmission, TransmissionKind } from "./cars/types";
export { roster } from "./cars/roster";
export { createRng } from "./sim/rng";
export { COUNTDOWN_SECONDS, isValidLog, type InputLog, type InputType, type RaceInput } from "./sim/inputs";
export { DIFFICULTIES, type Difficulty, type DifficultyLevel } from "./sim/difficulty";
export { buildGearing, type Gearing } from "./sim/gearing";
export type { CarState, LaunchQuality, LaunchResult, ShiftQuality, ShiftRecord } from "./sim/carState";
export { NOS_DURATION_S, OVERHEAT_HEAT, launchRpmAt, type Driver } from "./sim/actions";
export { createAiDriver } from "./sim/ai";
export { FRESH_CONDITION, createHumanDriver, launchWindow, type Condition, type LaunchWindow } from "./sim/drivers";
export { MAX_RACE_S, addInput, advanceRace, isRaceOver, raceResult, raceTimeS, simulateRace, startRace, type RaceResult, type RaceRun, type RaceSetup, type Racer, type RacerResult } from "./sim/race";
export {
  applyWear,
  canRace,
  conditionOf,
  quotes,
  raceWear,
  repair,
  type Garage,
  type Part,
  type Quote,
  type Repaired,
  type Service,
  type Wear,
} from "./economy/garage";
export {
  DAILY_DIFFICULTY,
  DAILY_DISTANCE_M,
  dailyAccuracy,
  dailyMatchup,
  dailyReward,
  dayKey,
  type DailyMatchup,
} from "./economy/daily";
export {
  ENTRY_FEES,
  REFUND_CREDITS,
  STARTING_CREDITS,
  enterSeries,
  isSeriesOver,
  recordRace,
  refundIfBroke,
  wonSeries,
  type Entered,
  type Format,
  type Recorded,
  type Series,
  type SeriesFormat,
} from "./economy/series";
// New: form-based odds (what a series pays you) and lifetime win-rate stats.
export {
  FORM_WINDOW,
  MAX_PAYOUT_RATES,
  MIN_PAYOUT_RATE,
  formRate,
  offerFor,
  raceWinChance,
  recordForm,
  type Form,
  type FormResult,
} from "./economy/form";
export { recordStats, type DifficultyStats, type Stats } from "./economy/stats";

export {
  NAME_MAX,
  parseClientMessage,
  type ClientMessage,
  type CloseReason,
  type ErrorCode,
  type LiveResult,
  type PlayerView,
  type RacerSetup,
  type RoomPhase,
  type RoomSettings,
  type RoomNotice,
  type RoomView,
  type ServerMessage,
} from "./live/protocol";

export { HOUSE_TAX, LIVE_REFILL_CREDITS, LIVE_START_CREDITS, leavePenaltyFor, potFor, refillIfBroke } from "./live/money";
export {
  LOBBY_MS,
  START_LEAD_MS,
  WAITING_MS,
  createRoom,
  nextAlarm,
  stepRoom,
  type Change,
  type Joining,
  type LivePlayer,
  type LiveRace,
  type Outgoing,
  type RaceOutcome,
  type Room,
  type RoomEvent,
  type Step,
QUIT_MS,
} from "./live/room";

export { LIVE_DISTANCES_M, parseCreateRoom, type CreateRoomRequest, type RoomInfo } from "./live/settings";
export { LATE_TAP_S, acceptTap, judge, liveSetup, raceTimeAt } from "./live/referee";