import { newLoginCodeState, type LoginCodeState, type SendHistory } from "@redline/shared";

// The login code waiting for each email (as a hash), its strikes, and the send history the rate limit reads.

type CodeRow = {
  readonly code_hash: string | null;
  readonly expires_at: number;
  readonly wrong_tries: number;
  readonly last_sent_at: number;
  readonly window_start: number;
  readonly window_count: number;
};

export type StoredCode = {
  readonly codeHash: string | null; // null: already used
  readonly state: LoginCodeState;
  readonly history: SendHistory;
};

export const loadCode = async (db: D1Database, email: string): Promise<StoredCode | null> => {
  const row = await db.prepare("SELECT * FROM login_codes WHERE email = ?1").bind(email).first<CodeRow>();
  if (!row) return null;
  return {
    codeHash: row.code_hash,
    state: { expiresAt: row.expires_at, wrongTries: row.wrong_tries },
    history: { lastSentAt: row.last_sent_at, windowStart: row.window_start, windowCount: row.window_count },
  };
};

// A new code for this email replaces the old one: fresh 10 minutes, strikes back to 0.
export const saveCode = async (db: D1Database, email: string, codeHash: string, history: SendHistory, now: number): Promise<void> => {
  const state = newLoginCodeState(now);
  await db
    .prepare(
      `INSERT INTO login_codes (email, code_hash, expires_at, wrong_tries, last_sent_at, window_start, window_count)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
       ON CONFLICT (email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at,
         wrong_tries = excluded.wrong_tries, last_sent_at = excluded.last_sent_at,
         window_start = excluded.window_start, window_count = excluded.window_count`,
    )
    .bind(email, codeHash, state.expiresAt, state.wrongTries, history.lastSentAt, history.windowStart, history.windowCount)
    .run();
};

// Uses the code if the hash matches: one UPDATE that checks and clears it at once, so a code works only once
// even if two requests arrive together. True: it matched.
export const consumeCode = async (db: D1Database, email: string, codeHash: string): Promise<boolean> => {
  const row = await db
    .prepare("UPDATE login_codes SET code_hash = NULL WHERE email = ?1 AND code_hash = ?2 RETURNING email")
    .bind(email, codeHash)
    .first();
  return row !== null;
};

// One more strike against the waiting code.
export const addWrongTry = async (db: D1Database, email: string): Promise<void> => {
  await db.prepare("UPDATE login_codes SET wrong_tries = wrong_tries + 1 WHERE email = ?1").bind(email).run();
};