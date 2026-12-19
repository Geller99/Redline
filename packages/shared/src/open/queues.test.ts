import { describe, expect, it } from "vitest";
import {
  EMPTY_QUEUES,
  MATCHED_KEEP_MS,
  RETRY_MS,
  SEARCH_MS,
  cancel,
  due,
  found,
  join,
  nextWake,
  openSettings,
  parseMatchTicket,
  parseOpenMatch,
  prune,
  retryLater,
  ticketOf,
  type Seeker,
} from "./queues";

// Havoc and Jay in the sport / 50 CR queue, Kay in sport / 100.
const seeker = (userId: string, now: number, stake: 50 | 100 = 50): Seeker =>
  ({ userId, carId: "corvette-z06", tier: "sport", stake, rank: "KINGPIN", until: now + SEARCH_MS });

describe("open queues", () => {
  it("alone in a queue: you wait, and the ticket says until when", () => {
    const { queues, rival } = join(EMPTY_QUEUES, seeker("havoc", 0), 0);
    expect(rival).toBeNull();
    expect(ticketOf(queues, "havoc")).toEqual({ status: "searching", tier: "sport", stake: 50, until: SEARCH_MS });
  });

  it("the next driver in the same queue is matched with the one waiting longest; another queue isn't", () => {
    const a = join(EMPTY_QUEUES, seeker("havoc", 0), 0).queues;
    const b = join(a, seeker("kay", 500, 100), 500);
    expect(b.rival).toBeNull(); // 100 CR is another queue
    const jay = join(b.queues, seeker("jay", 2000), 2000);
    expect(jay.rival?.userId).toBe("havoc");
    expect(jay.queues.seekers.map((s) => s.userId)).toEqual(["kay"]); // havoc left the queue, jay never joined it
    const viper = join(join(jay.queues, seeker("viper", 3000), 3000).queues, seeker("ghost", 3500), 3500);
    expect(viper.rival?.userId).toBe("viper"); // the longest-waiting driver in the queue goes first
  });

  it("a driver whose 15 s ran out isn't matched with a human any more", () => {
    const a = join(EMPTY_QUEUES, seeker("havoc", 0), 0).queues;
    expect(join(a, seeker("jay", SEARCH_MS), SEARCH_MS).rival).toBeNull();
  });

  it("searching again replaces your old search", () => {
    const a = join(EMPTY_QUEUES, seeker("havoc", 0), 0).queues;
    const b = join(a, seeker("havoc", 5000, 100), 5000).queues;
    expect(b.seekers).toHaveLength(1);
    expect(ticketOf(b, "havoc")).toMatchObject({ stake: 100 });
  });

  it("a room found: both tickets carry its code for a minute, then it's forgotten", () => {
    const q = found(EMPTY_QUEUES, ["havoc", "jay"], "48217", 1000);
    expect(ticketOf(q, "jay")).toEqual({ status: "matched", code: "48217" });
    expect(ticketOf(prune(q, 1000 + MATCHED_KEEP_MS), "jay")).toEqual({ status: "none" });
  });

  it("due, retry later, cancel, and when to wake", () => {
    const q = join(join(EMPTY_QUEUES, seeker("havoc", 0), 0).queues, seeker("kay", 3000, 100), 3000).queues;
    expect(nextWake(q)).toBe(SEARCH_MS);
    expect(due(q, SEARCH_MS).map((s) => s.userId)).toEqual(["havoc"]);
    const later = retryLater(q, "havoc", SEARCH_MS);
    expect(due(later, SEARCH_MS)).toEqual([]);
    expect(nextWake(later)).toBe(3000 + SEARCH_MS);
    expect(ticketOf(later, "havoc")).toMatchObject({ until: SEARCH_MS + RETRY_MS });
    expect(ticketOf(cancel(later, "havoc"), "havoc")).toEqual({ status: "none" });
    expect(nextWake(EMPTY_QUEUES)).toBeNull();
  });
});

describe("open match requests", () => {
  it("the tier comes from the car; only 50 or 100 CR", () => {
    expect(parseOpenMatch({ carId: "corvette-z06", stake: 100 })).toEqual({ carId: "corvette-z06", tier: "sport", stake: 100 });
    expect(parseOpenMatch({ carId: "corvette-z06", stake: 25 })).toBeNull();
    expect(parseOpenMatch({ carId: "no-such-car", stake: 50 })).toBeNull();
    expect(parseOpenMatch(null)).toBeNull();
  });

  it("open rooms: ¼ mile, Sport, open", () => {
    expect(openSettings("elite", 100)).toEqual({ finishM: 402.336, difficulty: "sport", tier: "elite", stake: 100, open: true });
  });

  it("tickets survive the trip and bad ones are refused", () => {
    const tickets = [
      { status: "searching", tier: "street", stake: 50, until: 123 },
      { status: "matched", code: "48217" },
      { status: "none" },
    ] as const;
    for (const t of tickets) expect(parseMatchTicket(JSON.parse(JSON.stringify(t)))).toEqual(t);
    expect(parseMatchTicket({ status: "matched", code: "abc" })).toBeNull();
    expect(parseMatchTicket({ status: "searching", tier: "street", stake: 75, until: 1 })).toBeNull();
  });
});
