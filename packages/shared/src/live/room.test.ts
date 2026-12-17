import { describe, expect, it } from "vitest";
import { LIVE_REFILL_CREDITS, potFor } from "./money";
import type { ClientMessage } from "./protocol";
import { LOBBY_MS, QUIT_MS, START_LEAD_MS, WAITING_MS, createRoom, nextAlarm, stepRoom, type Joining, type Room, type RoomEvent, type Step } from "./room";

// Sport-tier room, 100 CR stake. Havoc creates it, Jay joins.
const SETTINGS = { finishM: 402.336, difficulty: "sport", tier: "sport", stake: 100 } as const;
const havoc: Joining = { playerId: "havoc", name: "Havoc", carId: "corvette-z06", credits: 1000, garage: {} };
const jay: Joining = { playerId: "jay", name: "Jay", carId: "mustang-gt", credits: 1000, garage: {} };

// Runs events in order at the given times; returns the last step.
const run = (room: Room, ...events: [RoomEvent, number][]): Step => {
  let step: Step = { room, out: [], changes: [] };
  for (const [event, now] of events) {
    if (!step.room) throw new Error("room closed early");
    step = stepRoom(step.room, event, now);
  }
  return step;
};
const join = (j: Joining): RoomEvent => ({ kind: "join", joining: j });
const say = (playerId: string, msg: ClientMessage): RoomEvent => ({ kind: "message", playerId, msg });
const room = () => createRoom("48217", SETTINGS, 0);
const lobby = () => run(room(), [join(havoc), 0], [join(jay), 1000]).room!;
const racing = () => run(lobby(), [say("havoc", { type: "ready" }), 2000], [say("jay", { type: "ready" }), 3000]).room!;
const types = (step: Step, to: string) => step.out.filter((o) => o.to === to).map((o) => o.msg.type);

describe("joining", () => {
  it("second player starts the 10 s lobby timer", () => {
    const r = lobby();
    expect(r.phase).toBe("lobby");
    expect(r.startsAt).toBe(1000 + LOBBY_MS);
  });

  it("turns away a third player, a wrong-tier car, and anyone who can't afford the stake", () => {
    expect(types(stepRoom(lobby(), join({ ...jay, playerId: "kim" }), 0), "kim")).toEqual(["error"]);
    const wrongTier = stepRoom(room(), join({ ...havoc, carId: "civic-type-r" }), 0);
    expect(wrongTier.out[0]?.msg).toEqual({ type: "error", code: "wrong_tier" });
    const poor = stepRoom(room(), join({ ...havoc, credits: 60 }), 0);
    expect(poor.out[0]?.msg).toEqual({ type: "error", code: "cant_afford" });
  });

  it("refills a broke player on the way in", () => {
    const step = stepRoom(room(), join({ ...havoc, credits: 10 }), 0);
    expect(step.room?.players[0]?.credits).toBe(LIVE_REFILL_CREDITS);
    expect(step.changes).toEqual([{ playerId: "havoc", credits: LIVE_REFILL_CREDITS - 10 }]);
  });

  it("a rejoin keeps the same seat", () => {
    const r = run(lobby(), [say("jay", { type: "ping", sentAt: 1 }), 1500], [join(jay), 1600]).room!;
    expect(r.players.map((p) => p.playerId)).toEqual(["havoc", "jay"]);
  });
});

describe("starting", () => {
  it("both ready: takes the stakes and sends the start", () => {
    const step = run(lobby(), [say("havoc", { type: "ready" }), 2000], [say("jay", { type: "ready" }), 3000]);
    expect(step.room?.phase).toBe("racing");
    expect(step.room?.players.map((p) => p.credits)).toEqual([900, 900]);
    expect(step.changes).toEqual([{ playerId: "havoc", credits: -100 }, { playerId: "jay", credits: -100 }]);
    const start = step.out.find((o) => o.to === "jay")?.msg;
    expect(start).toMatchObject({ type: "start", startAt: 3000 + START_LEAD_MS });
  });

  it("the timer starts the race even if nobody readied", () => {
    const step = stepRoom(lobby(), { kind: "tick" }, 1000 + LOBBY_MS);
    expect(step.room?.phase).toBe("racing");
  });

  it("changing car un-readies you; wrong-tier cars are refused", () => {
    const r = run(lobby(), [say("havoc", { type: "ready" }), 2000], [say("havoc", { type: "car", carId: "supra-mk4" }), 2500]).room!;
    expect(r.players[0]).toMatchObject({ carId: "supra-mk4", ready: false });
    expect(stepRoom(r, say("havoc", { type: "car", carId: "civic-type-r" }), 2600).out[0]?.msg).toEqual({ type: "error", code: "wrong_tier" });
  });
});

describe("leaving", () => {
  it("the joiner leaving the lobby pays the host half their stake; the host keeps the room", () => {
    const step = stepRoom(lobby(), say("jay", { type: "leave" }), 2000);
    expect(step.room?.phase).toBe("waiting");
    expect(step.room?.players.map((p) => [p.playerId, p.credits])).toEqual([["havoc", 1050]]);
    expect(step.changes).toEqual([{ playerId: "jay", credits: -50 }, { playerId: "havoc", credits: 50 }]);
    expect(step.out.find((o) => o.msg.type === "notice")).toEqual({
      to: "havoc", msg: { type: "notice", notice: { kind: "left", name: "Jay", paid: 50, roomClosed: false } },
    });
  });

  it("the host leaving closes the room and sends the joiner back", () => {
    const step = stepRoom(lobby(), say("havoc", { type: "leave" }), 2000);
    expect(step.room).toBeNull();
    expect(step.out.map((o) => [o.to, o.msg])).toEqual([
      ["jay", { type: "notice", notice: { kind: "left", name: "Havoc", paid: 50, roomClosed: true } }],
      ["jay", { type: "closed", reason: "host_left" }],
    ]);
  });

  it("the host's room holds while they're away sharing the link, until its minute is up", () => {
    const r = stepRoom(run(room(), [join(havoc), 0]).room!, { kind: "disconnect", playerId: "havoc" }, 1000).room!;
    expect(r.players[0]?.goneSince).toBe(1000);
    expect(nextAlarm(r)).toBe(WAITING_MS);
    const back = stepRoom(r, join(havoc), 30_000).room!; // back from WhatsApp: same room
    expect(back.players[0]?.goneSince).toBeNull();
    expect(stepRoom(r, { kind: "tick" }, WAITING_MS).room).toBeNull(); // never came back: the room's minute is up
  });

  it("still gone when the lobby timer ends: that counts as leaving", () => {
    const r = stepRoom(lobby(), { kind: "disconnect", playerId: "jay" }, 2000).room!;
    const step = stepRoom(r, { kind: "tick" }, 1000 + LOBBY_MS);
    expect(step.room?.phase).toBe("waiting");
    expect(step.changes).toEqual([{ playerId: "jay", credits: -50 }, { playerId: "havoc", credits: 50 }]);
  });

  it("quitting mid-race (socket closed) forfeits on the spot: the other driver takes the pot", () => {
    const step = stepRoom(racing(), { kind: "disconnect", playerId: "jay" }, 9000);
    expect(step.out.find((o) => o.to === "havoc")?.msg).toMatchObject({ type: "result", result: { winner: 0, forfeit: true, paid: potFor(100) } });
    expect(step.changes.find((c) => c.playerId === "jay")?.credits).toBe(0); // the stake's gone, nothing back
    expect(step.room?.phase).toBe("waiting"); // Jay's out; Havoc (the host) keeps the room
  });

  it("a room nobody joins closes after a minute", () => {
    const r = run(room(), [join(havoc), 0]).room!;
    expect(stepRoom(r, { kind: "tick" }, WAITING_MS).room).toBeNull();
  });

  it("a driver who drops after the race leaves at once: the room waits a minute for someone new", () => {
    const wear = [{ engine: 1, tires: 1 }, { engine: 1, tires: 1 }];
    const done = stepRoom(racing(), { kind: "raceOver", outcome: { winner: 1, timesS: [8, 7.5], marginM: 9, wear } }, 15000).room!;
    const step = stepRoom(done, { kind: "disconnect", playerId: "jay" }, 16000);
    expect(step.room?.phase).toBe("waiting");
    expect(step.room?.players.length).toBe(1);
    expect(step.room?.expiresAt).toBe(16000 + WAITING_MS);
    expect(step.out[0]?.msg).toMatchObject({ type: "notice", notice: { kind: "left", name: "Jay", roomClosed: false } });
    expect(stepRoom(step.room!, { kind: "tick" }, 16000 + WAITING_MS).room).toBeNull(); // nobody came: closed
  });

  it("LEAVE mid-race is the same: forfeit on the spot", () => {
    const step = stepRoom(racing(), say("jay", { type: "leave" }), 9000);
    expect(step.out.find((o) => o.to === "havoc")?.msg).toMatchObject({ type: "result", result: { winner: 0, forfeit: true } });
  });

  it("3 s without a heartbeat mid-race: you've quit", () => {
    const r = racing(); // countdown starts at 3000 + START_LEAD_MS
    const beating = stepRoom(r, say("havoc", { type: "beat", t: 1 }), 6000).room!; // Havoc's phone keeps beating
    expect(nextAlarm(beating)).toBe(3000 + START_LEAD_MS + QUIT_MS); // Jay's quit line comes first
    const step = stepRoom(beating, { kind: "tick" }, 3000 + START_LEAD_MS + QUIT_MS);
    expect(step.out.find((o) => o.to === "havoc")?.msg).toMatchObject({ type: "result", result: { winner: 0, forfeit: true } });
  });

  it("both quit at once: nobody wins, both stakes go back", () => {
    const step = stepRoom(racing(), { kind: "tick" }, 3000 + START_LEAD_MS + QUIT_MS);
    expect(step.changes.filter((c) => c.credits === 100).length).toBe(2);
    expect(step.room).toBeNull(); // both gone: the room's over
  });
});

describe("racing and settling", () => {
  it("relays taps to the opponent only, and only while racing", () => {
    // The countdown starts at 3000 + START_LEAD_MS; the green is 3 s later. This tap is made 1.2 s after the green.
    const green = 3000 + START_LEAD_MS + 3000;
    const tap = say("havoc", { type: "tap", input: { t: 1.2, type: "shift" } });
    const step = stepRoom(racing(), tap, green + 1200);
    expect(step.out).toEqual([{ to: "jay", msg: { type: "oppTap", input: { t: 1.2, type: "shift" } } }]);
    expect(step.room?.race?.logs[0]).toEqual([{ t: 1.2, type: "shift" }]); // kept for the referee
    expect(stepRoom(lobby(), tap, 5000).out[0]?.msg).toEqual({ type: "error", code: "not_now" });
  });

  it("the referee settles the race from the heartbeats once it's decided", () => {
    const green = 3000 + START_LEAD_MS + 3000;
    const beat = say("jay", { type: "beat", t: 0 });
    expect(stepRoom(racing(), beat, green + 4000).room?.phase).toBe("racing"); // nobody's home at 4 s
    const done = stepRoom(racing(), beat, green + 70_000); // nobody tapped at all: the 60 s limit decides
    expect(done.room?.phase).toBe("result");
    expect(done.out.some((o) => o.msg.type === "result")).toBe(true);
  });

  it("pays the winner the pot and applies wear to both cars", () => {
    const wear = [{ engine: 2, tires: 6 }, { engine: 1.7, tires: 5 }];
    const step = stepRoom(racing(), { kind: "raceOver", outcome: { winner: 0, timesS: [7.4, 7.7], marginM: 3.4, wear } }, 15000);
    expect(step.room?.phase).toBe("result");
    expect(step.room?.players.map((p) => p.credits)).toEqual([900 + potFor(100), 900]);
    expect(step.room?.players[0]?.garage["corvette-z06"]).toEqual({ engineHealth: 98, tireHealth: 94 });
    expect(step.changes[0]).toEqual({ playerId: "havoc", credits: 190, wear: { carId: "corvette-z06", wear: wear[0] } });
    expect(step.out.find((o) => o.to === "jay")?.msg).toMatchObject({ type: "result", result: { winner: 0, paid: 0, credits: 900 } });
  });

  it("refunds both stakes if nobody finishes", () => {
    const none = { engine: 0, tires: 0 };
    const step = stepRoom(racing(), { kind: "raceOver", outcome: { winner: null, timesS: [null, null], marginM: 0, wear: [none, none] } }, 70000);
    expect(step.room?.players.map((p) => p.credits)).toEqual([1000, 1000]);
  });

  it("rematch: one offer shows on the other's card; both in starts the next race at once", () => {
    const none = { engine: 0, tires: 0 };
    const done = stepRoom(racing(), { kind: "raceOver", outcome: { winner: 1, timesS: [8, 7], marginM: 2, wear: [none, none] } }, 15000).room!;
    const offered = stepRoom(done, say("havoc", { type: "rematch" }), 16000);
    const jaysView = offered.out.find((o) => o.to === "jay" && o.msg.type === "room")?.msg;
    expect(jaysView).toMatchObject({ room: { phase: "result", players: [{ name: "Havoc", rematch: true }, { name: "Jay", rematch: false }] } });
    const step = stepRoom(offered.room!, say("jay", { type: "rematch" }), 17000);
    expect(step.room?.phase).toBe("racing"); // no lobby: straight to the countdown
    expect(step.room?.round).toBe(2);
    expect(step.out.filter((o) => o.msg.type === "start").length).toBe(2);
  });

  it("a result nobody rematches closes the room for both after a minute", () => {
    const none = { engine: 0, tires: 0 };
    const done = stepRoom(racing(), { kind: "raceOver", outcome: { winner: 1, timesS: [8, 7], marginM: 2, wear: [none, none] } }, 15000).room!;
    expect(done.expiresAt).toBe(15000 + WAITING_MS);
    expect(stepRoom(done, { kind: "tick" }, 15000 + WAITING_MS - 1).room?.phase).toBe("result");
    const closed = stepRoom(done, { kind: "tick" }, 15000 + WAITING_MS);
    expect(closed.room).toBeNull();
    expect(closed.out.map((o) => o.msg)).toEqual([{ type: "closed", reason: "no_rematch" }, { type: "closed", reason: "no_rematch" }]);
  });

  it("declining a rematch is leaving: the guest goes, the host keeps the room and can invite someone new", () => {
    const none = { engine: 0, tires: 0 };
    const done = stepRoom(racing(), { kind: "raceOver", outcome: { winner: 1, timesS: [8, 7], marginM: 2, wear: [none, none] } }, 15000).room!;
    const offered = stepRoom(done, say("havoc", { type: "rematch" }), 16000).room!;
    const step = stepRoom(offered, say("jay", { type: "leave" }), 17000);
    expect(step.room?.phase).toBe("waiting");
    expect(step.room?.players.map((p) => p.playerId)).toEqual(["havoc"]);
    expect(step.room?.expiresAt).toBe(17000 + WAITING_MS);
  });
});