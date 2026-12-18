import { LIVE_START_CREDITS, nameKey, type Me } from "@redline/shared";
import { newUserId } from "../auth/crypto";
import { balanceOf, ledgerRow } from "./ledger";

// Users and how they sign in. Email is the only sign-in method for now.

type UserRow = { readonly id: string; readonly name: string | null };

// The user who signs in with this email, or null if it's new.
export const findByEmail = async (db: D1Database, email: string): Promise<string | null> => {
  const row = await db
    .prepare("SELECT user_id FROM logins WHERE method = 'email' AND subject = ?1")
    .bind(email)
    .first<{ user_id: string }>();
  return row?.user_id ?? null;
};

// A brand-new account: the user, their email login and the 1,000 CR start, in one batch (all or nothing).
// Two first logins for the same email at the same moment: the second batch hits the login's primary key
// and fails whole, so we look the winner up instead of making a twin.
export const createUser = async (db: D1Database, email: string): Promise<string> => {
  const id = newUserId();
  const now = Date.now();
  try {
    await db.batch([
      db.prepare("INSERT INTO users (id, name, name_key, created_at) VALUES (?1, NULL, NULL, ?2)").bind(id, now),
      db.prepare("INSERT INTO logins (method, subject, user_id, created_at) VALUES ('email', ?1, ?2, ?3)").bind(email, id, now),
      ledgerRow(db, { userId: id, currency: "CR", amount: LIVE_START_CREDITS, reason: "signup", ref: null }, now),
    ]);
    return id;
  } catch (err) {
    const existing = await findByEmail(db, email);
    if (existing) return existing;
    throw err; // something else went wrong: let the route answer 500
  }
};

// The signed-in player as the browser sees them. Null if the user no longer exists.
export const loadMe = async (db: D1Database, userId: string): Promise<Me | null> => {
  const user = await db.prepare("SELECT id, name FROM users WHERE id = ?1").bind(userId).first<UserRow>();
  if (!user) return null;
  return { id: user.id, name: user.name, balance: await balanceOf(db, userId, "CR"), currency: "CR" };
};

// Just the name (the room needs it at the door). Null: no user, or no name picked yet.
export const loadName = async (db: D1Database, userId: string): Promise<string | null> => {
  const row = await db.prepare("SELECT name FROM users WHERE id = ?1").bind(userId).first<{ name: string | null }>();
  return row?.name ?? null;
};

// Is this name free? Case ignored: "havoc" is taken if "Havoc" exists.
export const isNameFree = async (db: D1Database, name: string): Promise<boolean> =>
  (await db.prepare("SELECT 1 FROM users WHERE name_key = ?1").bind(nameKey(name)).first()) === null;

export type NameResult = "ok" | "nameTaken" | "nameSet";

// Gives a new account its name, once. `name IS NULL` in the WHERE makes it once-only even if two
// requests race, and the UNIQUE name_key column makes the database the final judge of "taken".
export const claimName = async (db: D1Database, userId: string, name: string): Promise<NameResult> => {
  try {
    const result = await db
      .prepare("UPDATE users SET name = ?1, name_key = ?2 WHERE id = ?3 AND name IS NULL")
      .bind(name, nameKey(name), userId)
      .run();
    return result.meta.changes === 1 ? "ok" : "nameSet";
  } catch (err) {
    if (err instanceof Error && err.message.includes("UNIQUE")) return "nameTaken";
    throw err;
  }
};