import { DurableObject } from "cloudflare:workers";
import {
  createRoom,
  nextAlarm,
  parseClientMessage,
  stepRoom,
  type Room,
  type RoomEvent,
  type RoomInfo,
  type RoomSettings,
  type ServerMessage,
} from "@redline/shared";
import { applyChanges, loadJoining } from "./db";

// One live room = one Durable Object: a tiny server Cloudflare creates per room code.
// It holds the sockets, the alarm and the saved room. The rules live in @redline/shared (stepRoom);
// this class only does the I/O around them: read messages, send replies, save, schedule, pay.
// (Cloudflare calls these as class methods, so they stay methods instead of arrow functions.)

// What each socket remembers about itself. Survives hibernation (the room sleeping between messages).
type Attachment = { readonly playerId: string };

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
    return { settings: this.room.settings, players: this.room.players.length, phase: this.room.phase };
  }

  // GET /api/rooms/:code/ws arrives here: open a socket into this room.
  async fetch(): Promise<Response> {
    if (!this.room) return new Response("Room not found", { status: 404 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server); // hibernatable: sockets stay open while the room sleeps
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): Promise<void> {
    if (typeof data !== "string") return;
    const msg = parseClientMessage(data);
    if (!msg) return this.send(ws, { type: "error", code: "bad_message" });

    if (msg.type === "join") {
      const joining = await loadJoining(this.env.DB, msg); // the database first (async)...
      ws.serializeAttachment({ playerId: msg.playerId } satisfies Attachment);
      // ...a newer socket for the same player replaces the old one (refresh, second tab)
      for (const old of this.socketsOf(msg.playerId)) {
        if (old === ws) continue;
        this.send(old, { type: "closed", reason: "replaced" });
        this.close(old, "replaced");
      }
      return this.apply({ kind: "join", joining }); // ...then the rules, on the room as it is right now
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

  // One event through the rules, then do what they say.
  private apply = async (event: RoomEvent): Promise<void> => {
    if (!this.room) return;
    const step = stepRoom(this.room, event, Date.now()); // synchronous: nothing can interleave here
    this.room = step.room;
    for (const { to, msg } of step.out) for (const ws of this.socketsOf(to)) this.send(ws, msg);
    this.closeLeavers();
    await this.save();
    await applyChanges(this.env.DB, step.changes);
  };

  // Close sockets whose player left (or was turned away). Mid-race leavers stay in the room, greyed out.
  private closeLeavers = (): void => {
    for (const ws of this.ctx.getWebSockets()) {
      const playerId = this.playerOf(ws);
      if (!playerId) continue; // hasn't joined yet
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

  private playerOf = (ws: WebSocket): string | null =>
    (ws.deserializeAttachment() as Attachment | null)?.playerId ?? null;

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