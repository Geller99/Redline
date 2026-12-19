import { crewMatches, crewRace, crewRacesFor } from "@redline/shared";
import { ensureCrew, loadCrewWallets, topUpCrew } from "../db/crew";
import { ledgerRow } from "../db/ledger";
import { raceRows } from "../db/races";

// The crews' shift: the cron runs this every 5 minutes. A handful of crew-vs-crew races, simulated here
// in one go (no rooms, no sockets), saved exactly like live races so they feed ON THE STRIP,
// "races on the strip right now" and RANKINGS. Broke crew drivers get their daily top-up first.

const BATCH_MS = 5 * 60_000; // the races are spread over the 5 minutes that just went by

export const runCrewShift = async (db: D1Database, now: number): Promise<void> => {
  await ensureCrew(db, now);
  await topUpCrew(db, now);
  const wallets = await loadCrewWallets(db);
  const matches = crewMatches(wallets, crewRacesFor(now), `shift-${now}`);
  if (matches.length === 0) return;

  // Each race gets its own start time in the last 5 minutes, early enough to have finished by now.
  const statements = matches.flatMap((m, i) => {
    const startAt = now - BATCH_MS + Math.floor((i * BATCH_MS) / matches.length);
    const { record, changes } = crewRace(m, `CREW-${startAt}-${i}`, startAt);
    return [
      ...raceRows(db, record), // the race first: the ledger rows point at it
      ...changes.map((c) => ledgerRow(db, { userId: c.playerId, currency: "CR", amount: c.credits, reason: c.reason, ref: c.ref }, record.endedAt)),
    ];
  });
  await db.batch(statements); // all of this batch or none of it
};
