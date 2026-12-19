import { DurableObject } from "cloudflare:workers";
import {
  EMPTY_QUEUES,
  cancelSearch,
  crewCar,
  crewLevel,
  dueSeekers,
  foundRoom,
  joinQueue,
  openSettings,
  pickCrew,
  pruneQueues,
  queuesWake,
  retryLater,
  ticketOf,
  type CrewDriver,
  type MatchTicket,
  type OpenStake,
  type Queues,
  type Seeker,
  type Tier,
} from "@redline/shared";
import { ensureCrew, loadCrewWallets } from "./db/crew";
import { newCode } from "./routes/rooms";

// The Matchmaker: one Durable Object for the whole game (idFromName("global")) holding the 6 open queues.
// FIND RACE lands in find(): a human already waiting in your queue → a room for you both, at once.
// Nobody in 15 s → the alarm (or your next poll) seats a crew driver in a fresh room for you.
// The queue rules live in @redline/shared (open/queues.ts); this class stores them, wakes up and makes rooms.
// (Cloudflare calls these as class methods, so they stay methods instead of arrow functions.)

const CREW_BUSY_MS = 3 * 60_000; // a crew driver just seated isn't offered to anyone else for a while
const CODE_TRIES = 5;

export class Matchmaker extends DurableObject<Env> {
  private queues: Queues = EMPTY_QUEUES;
  private busy: Readonly<Record<string, number>> = {}; // crew id → busy until (ms)
  private lock: Promise<void> = Promise.resolve(); // one call at a time: two FIND RACEs can't grab the same rival

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.queues = (await ctx.storage.get<Queues>("queues")) ?? EMPTY_QUEUES;
      this.busy = (await ctx.storage.get<Record<string, number>>("busy")) ?? {};
    });
  }

  // FIND RACE. The answer: searching (until when), or matched with a room code to join.
  async find(seeker: Seeker): Promise<MatchTicket> {
    return this.serial(async () => {
      const now = Date.now();
      const { queues, rival } = joinQueue(pruneQueues(this.queues, now), seeker, now);
      this.queues = queues;
      if (rival) {
        const code = await this.makeRoom(seeker.tier, seeker.stake, null, now);
        // No room code free (very rare): both go back in the queue and the next try picks them up.
        this.queues = code
          ? foundRoom(this.queues, [rival.userId, seeker.userId], code, now)
          : { ...this.queues, seekers: [...this.queues.seekers, rival, seeker] };
      }
      await this.save();
      return ticketOf(this.queues, seeker.userId);
    });
  }

  // The phone asks every second how the search is going. A search whose 15 s ran out gets its crew driver here
  // if the alarm hasn't got to it yet.
  async poll(userId: string): Promise<MatchTicket> {
    return this.serial(async () => {
      await this.seatCrews(Date.now());
      return ticketOf(this.queues, userId);
    });
  }

  // CANCEL: out of the queue.
  async cancel(userId: string): Promise<void> {
    return this.serial(async () => {
      this.queues = cancelSearch(this.queues, userId);
      await this.save();
    });
  }

  async alarm(): Promise<void> {
    await this.serial(() => this.seatCrews(Date.now()));
  }

  // Runs calls one after another, even across awaits (the database, other Durable Objects).
  private serial = <T>(fn: () => Promise<T>): Promise<T> => {
    const run = this.lock.then(fn);
    this.lock = run.then(() => undefined, () => undefined);
    return run;
  };

  // Everyone whose 15 s ran out gets a crew driver near their rank, who can afford the stake and isn't busy.
  // None free (or no room code): they wait 5 s more and it tries again.
  private seatCrews = async (now: number): Promise<void> => {
    this.queues = pruneQueues(this.queues, now);
    this.busy = Object.fromEntries(Object.entries(this.busy).filter(([, until]) => until > now));
    const waiting = dueSeekers(this.queues, now);
    if (waiting.length > 0) {
      // The cron seeds the crews; the very first search after a deploy may beat it there.
      let wallets = await loadCrewWallets(this.env.DB);
      if (wallets.length === 0) {
        await ensureCrew(this.env.DB, now);
        wallets = await loadCrewWallets(this.env.DB);
      }
      for (const s of waiting) {
        const free = wallets.filter((w) => w.credits >= s.stake && !(w.driver.id in this.busy)).map((w) => w.driver);
        const crew = pickCrew(free, s.rank, now, Math.random());
        const code = crew ? await this.makeRoom(s.tier, s.stake, crew, now) : null;
        if (crew && code) {
          this.busy = { ...this.busy, [crew.id]: now + CREW_BUSY_MS };
          this.queues = foundRoom(this.queues, [s.userId], code, now);
        } else {
          this.queues = retryLater(this.queues, s.userId, now);
        }
      }
    }
    await this.save();
  };

  // A fresh open room (¼ mile, Sport, this tier and stake), with a crew driver already in its seat if given.
  // Null: no free code, or the crew driver was turned away (the empty room closes by itself in 20 s).
  private makeRoom = async (tier: Tier, stake: OpenStake, crew: CrewDriver | null, now: number): Promise<string | null> => {
    for (let tries = 0; tries < CODE_TRIES; tries++) {
      const code = newCode();
      const room = this.env.ROOMS.get(this.env.ROOMS.idFromName(code));
      if (!(await room.init(code, openSettings(tier, stake)))) continue; // code in use: another one
      if (!crew) return code;
      const seated = await room.addCrew(crew.id, crewCar(crew, tier), { tag: crew.crew, level: crewLevel(crew, now), readyAt: null, mood: crew.mood, races: 0, offerAt: null, leaveAt: null });
      return seated ? code : null;
    }
    return null;
  };

  // Persist the queues, and wake up when the next search runs out (or an old answer should go).
  private save = async (): Promise<void> => {
    const { storage } = this.ctx;
    await storage.put("queues", this.queues);
    await storage.put("busy", this.busy);
    const at = queuesWake(this.queues);
    if (at === null) await storage.deleteAlarm();
    else await storage.setAlarm(at);
  };
}
