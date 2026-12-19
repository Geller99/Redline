import { DurableObject } from "cloudflare:workers";
import {
  createRoom,
  nextAlarm,
  parseClientMessage,
  stepRoom,
  type Change,
  type CrewSeat,
  type Joining,
  type RaceRecord,
  type Room,
  type RoomEvent,
  type RoomInfo,
  type RoomSettings,
  type ServerMessage,
} from "@redline/shared";
import { USER_HEADER } from "./env";
import { loadGarage, wearRow } from "./db/garage";
import { balanceOf, ledgerRow } from "./db/ledger";
import { loadRankRaces, raceRows } from "./db/races";
import { touchPeak } from "./db/peak";
import { loadName } from "./db/users";

// One live room = one Durable Object: a tiny server Cloudflare creates per room code.
// It holds the sockets, the alarm and the saved room. The rules live in @redline/shared (stepRoom);
// this class only does the I/O around them: read messages, send replies, save, schedule, pay.
// (Cloudflare calls these as class methods, so they stay methods instead of arrow functions.)

// What each socket remembers about itself. Survives hibernation (the room sleeping between messages).
// userId comes from the Worker (the session cookie), never from the browser.
type Attachment = { readonly userId: string; readonly joined: boolean };

export class RaceRoom extends DurableObject<Env> {
  private room: Room | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // Waking up: load the saved room before any message is handled.
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get<Room>("room")) ?? null;
    });
  }

  // Called from POST /api/rooms. False if this code is already in use.
  async init(code: string, settings: RoomSettings): Promise<boolean> {
    if (this.room) return false;
    this.room = createRoom(code, settings, Date.now());
    await this.save();
    return true;
  }

  // Called from GET /api/rooms/:code: what a joiner needs to know before joining (tier, stake). Null if no room.
  async info(): Promise<RoomInfo | null> {
    if (!this.room) return null;
    const host = this.room.players.find((p) => p.playerId === this.room?.hostId)?.name ?? null;
    return { settings: this.room.settings, players: this.room.players.length, phase: this.room.phase, hostName: host };
  }

  // The Matchmaker seats a crew driver in a fresh open room (no socket: the rules drive it).
  // True when they're in; false if the door turned them away (can't afford it, wrong car).
  async addCrew(crewId: string, carId: string, crew: CrewSeat): Promise<boolean> {
    const joining = await this.loadJoining(crewId, carId);
    if (!joining) return false;
    await this.apply({ kind: "join", joining: { ...joining, crew } });
    return this.room?.players.some((p) => p.playerId === crewId) ?? false;
  }

  // A challenge points at this room: only its host may send one, while they wait alone. Its settings, or null.
  async openFor(userId: string): Promise<RoomSettings | null> {
    const room = this.room;
    if (!room || room.phase !== "waiting" || room.hostId !== userId || room.players.length !== 1) return null;
    return room.settings;
  }

  // GET /api/rooms/:code/ws arrives here, already signed in: the Worker put the user id in USER_HEADER.
  async fetch(request: Request): Promise<Response> {
    if (!this.room) return new Response("Room not found", { status: 404 });
    const userId = request.headers.get(USER_HEADER);
    if (!userId) return new Response("Signed out", { status: 401 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server); // hibernatable: sockets stay open while the room sleeps
    server.serializeAttachment({ userId, joined: false } satisfies Attachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): Promise<void> {
    if (typeof data !== "string") return;
    const msg = parseClientMessage(data);
    if (!msg) return this.send(ws, { type: "error", code: "bad_message" });
    const attachment = this.attachmentOf(ws);
    if (!attachment) return this.send(ws, { type: "error", code: "bad_message" });

    if (msg.type === "join") {
      const joining = await this.loadJoining(attachment.userId, msg.carId); // the database first (async)...
      if (!joining) return this.send(ws, { type: "error", code: "not_found" }); // no driver name yet
      ws.serializeAttachment({ userId: attachment.userId, joined: true } satisfies Attachment);
      // ...a newer socket for the same player replaces the old one (refresh, second tab)
      for (const old of this.socketsOf(attachment.userId)) {
        if (old === ws) continue;
        this.send(old, { type: "closed", reason: "replaced" });
        this.close(old, "replaced");
      }
      await this.apply({ kind: "join", joining }); // ...then the rules, on the room as it is right now
      this.clearChallenge(attachment.userId);
      return;
    }

    const playerId = this.playerOf(ws);
    if (!playerId) return this.send(ws, { type: "error", code: "bad_message" }); // join first
    return this.apply({ kind: "message", playerId, msg });
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const playerId = this.playerOf(ws);
    // Still connected on another, OPEN socket (a newer tab)? Then this close doesn't count.
    // (The closing socket can still be listed here, half-closed: readyState rules it out.)
    if (!playerId || this.socketsOf(playerId).some((s) => s !== ws && s.readyState === WebSocket.OPEN)) return;
    await this.apply({ kind: "disconnect", playerId });
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  // The alarm set in save(): lobby timer ran out, or nobody joined in time.
  async alarm(): Promise<void> {
    await this.apply({ kind: "tick" });
  }

  // The room just filled: if the host had challenged this driver, that challenge leaves their FOR YOU.
  // In the background (waitUntil): the race doesn't wait on it.
  private clearChallenge = (joinerId: string): void => {
    const host = this.room?.hostId;
    if (!host || host === joinerId || this.room?.players.length !== 2) return;
    const hub = this.env.PLAYERS.get(this.env.PLAYERS.idFromName(joinerId));
    this.ctx.waitUntil(hub.removeChallenge(host));
  };

  // Everything the room needs to let a user in: their name, CR balance, garage, last 20 races (for rank) and best rank ever.
  // Null without a name.
  private loadJoining = async (userId: string, carId: string): Promise<Joining | null> => {
    const db = this.env.DB;
    const [name, credits, garage, rankRaces] = await Promise.all([
      loadName(db, userId), balanceOf(db, userId, "CR"), loadGarage(db, userId), loadRankRaces(db, userId),
    ]);
    if (!name) return null;
    const peak = await touchPeak(db, userId, rankRaces); // their best rank ever opens Kami cars
    return { playerId: userId, name, carId, credits, garage, rankRaces, peak };
  };

  // A step's finished race, money and wear, all in one batch (all or nothing): a race is never saved
  // without the money it moved, or the other way round. Each ledger row carries the rules' reason and ref.
  private saveChanges = async (records: readonly RaceRecord[], changes: readonly Change[]): Promise<void> => {
    const db = this.env.DB;
    const now = Date.now();
    const statements = [
      ...records.flatMap((r) => raceRows(db, r)), // first: the race the money below points at
      ...changes.flatMap((c) => [
        ...(c.credits !== 0 ? [ledgerRow(db, { userId: c.playerId, currency: "CR", amount: c.credits, reason: c.reason, ref: c.ref }, now)] : []),
        ...(c.wear ? [wearRow(db, c.playerId, c.wear.carId, c.wear.wear, now)] : []),
      ]),
    ];
    if (statements.length > 0) await db.batch(statements);
  };

  // One event through the rules, then do what they say.
  private apply = async (event: RoomEvent): Promise<void> => {
    if (!this.room) return;
    const step = stepRoom(this.room, event, Date.now()); // synchronous: nothing can interleave here
    this.room = step.room;
    for (const { to, msg } of step.out) for (const ws of this.socketsOf(to)) this.send(ws, msg);
    this.closeLeavers();
    await this.save();
    await this.saveChanges(step.records, step.changes);
  };

  // Close sockets whose player left (or was turned away). Mid-race leavers stay in the room, greyed out.
  // Sockets that haven't joined yet are left alone: they're still on their way in.
  private closeLeavers = (): void => {
    for (const ws of this.ctx.getWebSockets()) {
      const playerId = this.playerOf(ws);
      if (!playerId) continue;
      const player = this.room?.players.find((p) => p.playerId === playerId);
      if (!player || player.goneSince !== null) this.close(ws, "left");
    }
  };

  // Persist the room and its alarm, or wipe everything when the room is over (the code can be reused).
  private save = async (): Promise<void> => {
    const { storage } = this.ctx;
    if (!this.room) {
      await storage.deleteAlarm();
      await storage.deleteAll();
      return;
    }
    await storage.put("room", this.room);
    const at = nextAlarm(this.room);
    if (at === null) await storage.deleteAlarm();
    else await storage.setAlarm(at);
  };

  private attachmentOf = (ws: WebSocket): Attachment | null => ws.deserializeAttachment() as Attachment | null;

  // The player behind a socket, once it has joined. Null before that.
  private playerOf = (ws: WebSocket): string | null => {
    const a = this.attachmentOf(ws);
    return a?.joined ? a.userId : null;
  };

  private socketsOf = (playerId: string): WebSocket[] =>
    this.ctx.getWebSockets().filter((ws) => this.playerOf(ws) === playerId);

  // Sending to or closing a socket that's already gone throws. Either way there's nothing to do.
  private send = (ws: WebSocket, msg: ServerMessage): void => {
    try {
      ws.send(JSON.stringify(msg));
    } catch {}
  };

  private close = (ws: WebSocket, reason: string): void => {
    try {
      ws.close(1000, reason);
    } catch {}
  };
}