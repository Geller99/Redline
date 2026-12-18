import type { Currency, LedgerReason } from "@redline/shared";

// The ledger: every change of money as its own row. A balance is never stored, only added up,
// so it can't drift from the history that explains it.

// A user's balance in one currency. No rows yet: 0.
export const balanceOf = async (db: D1Database, userId: string, currency: Currency): Promise<number> => {
  const row = await db
    .prepare("SELECT COALESCE(SUM(amount), 0) AS balance FROM ledger WHERE user_id = ?1 AND currency = ?2")
    .bind(userId, currency)
    .first<{ balance: number }>();
  return row?.balance ?? 0;
};

export type LedgerEntry = {
  readonly userId: string;
  readonly currency: Currency;
  readonly amount: number; // + in, − out
  readonly reason: LedgerReason; // signup, stake, pot, refund, penalty, repair, refill
  readonly ref: string | null; // what caused it: a race id, a room code or a car id
};

// One row, prepared but not run: callers put it in a db.batch() with the change that caused it,
// so the money and the race (or the new account) are saved together or not at all.
export const ledgerRow = (db: D1Database, e: LedgerEntry, now: number): D1PreparedStatement =>
  db
    .prepare("INSERT INTO ledger (user_id, currency, amount, reason, ref, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
    .bind(e.userId, e.currency, e.amount, e.reason, e.ref, now);