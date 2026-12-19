import { ENTRY_FEES } from "../economy/series";

// Why a ledger row exists. A balance is the sum of the rows, and each one says what caused it.
// signup: the 1,000 CR every driver starts with · stake: put in at the start of a race · pot: the winner's take
// refund: nobody won, the stake comes back · penalty: leaving a lobby (half your stake) or receiving that half
// repair: the pit lane or the car check · refill: topped back up after going broke
// bonus: a guest who signed up after a Beat My Run run (ref = the run's id)
export type LedgerReason = "signup" | "stake" | "pot" | "refund" | "penalty" | "repair" | "refill" | "bonus";

// Live play money. Every player starts with 1,000 CR on the server; real wallets replace this later.
export const LIVE_START_CREDITS = 1000;
export const LIVE_REFILL_CREDITS = 500; // what a broke player is topped back up to
export const HOUSE_TAX = 0.05; // taken from the pot

// What the winner takes: both stakes minus the tax, rounded down (25 → 47, 100 → 190, 250 → 475).
export const potFor = (stake: number): number => Math.floor(stake * 2 * (1 - HOUSE_TAX));

// Losing to a crew driver costs half the stake: the other half comes back (rounded down: 25 → 12).
export const crewLossRefund = (stake: number): number => Math.floor(stake / 2);

// Leaving a room after joining and before the start: half your stake goes to the other player.
export const leavePenaltyFor = (stake: number): number => Math.floor(stake / 2);

// Can't afford the cheapest stake: topped back up. Credits are play money, never bought.
export const refillIfBroke = (credits: number): number =>
  credits < Math.min(...ENTRY_FEES) ? LIVE_REFILL_CREDITS : credits;