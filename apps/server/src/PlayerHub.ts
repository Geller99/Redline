import { DurableObject } from "cloudflare:workers";
import {
  EMPTY_HUB,
  addChallenge,
  forYouItems,
  liveChallenges,
  nextHubAlarm,
  removeChallenge,
  type Challenge,
  type ChallengeEnd,
  type HubMessage,
  type HubState,
  type Presence,
} from "@redline/shared";
import { USER_HEADER } from "./env";

// One PlayerHub per driver: a Durable Object named by their user id (idFromName(userId)).
// It knows if they're online (any of their tabs has its hub socket open), when they were last seen,
// and what's waiting in FOR YOU (challenges, for 60 s each). The rules live in @redline/shared (social/player).
// (Cloudflare calls these as class methods, so they stay methods instead of arrow functions.)

export class PlayerHub extends DurableObject<Env> {
  private hub: HubState = EMPTY_HUB;
  private owner: string | null = null; // whose hub this is: learned from the first socket or call

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.hub = (await ctx.storage.get<HubState>("hub")) ?? EMPTY_HUB;
      this.owner = (await ctx.storage.get<string>("owner")) ?? null;
    });
  }

  // GET /api/players/me/ws arrives here, signed in: the driver's own socket. Online while one is open.
  async fetch(request: Request): Promise<Response> {
    const userId = request.headers.get(USER_HEADER);
    if (!userId) return new Response("Signed out", { status: 401 });
    await this.learnOwner(userId);
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server); // hibernatable: the hub sleeps between events, the socket stays open
    this.send(server, { type: "forYou", items: forYouItems(this.hub, Date.now()) });
    return new Response(null, { status: 101, webSocket: client });
  }

  // The browser never needs to say anything on this socket.
  async webSocketMessage(): Promise<void> {}

  // The last open tab closed: seen now.
  async webSocketClose(ws: WebSocket): Promise<void> {
    if (this.openSockets().some((s) => s !== ws)) return;
    this.hub = { ...this.hub, lastSeen: Date.now() };
    await this.save();
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }

  // ── Called by the Worker and by other hubs (RPC) ──

  async presence(): Promise<Presence> {
    return { online: this.openSockets().length > 0, lastSeen: this.hub.lastSeen };
  }

  // Someone challenges this driver. False: they're offline (a challenge only goes to someone online).
  async challenge(toId: string, challenge: Challenge): Promise<boolean> {
    await this.learnOwner(toId);
    if (this.openSockets().length === 0) return false;
    this.hub = addChallenge(this.hub, challenge, Date.now());
    await this.save();
    this.pushForYou();
    return true;
  }

  // The challenger cancelled, or this driver joined their room: it leaves FOR YOU.
  async removeChallenge(fromId: string): Promise<void> {
    this.hub = removeChallenge(this.hub, fromId, Date.now());
    await this.save();
    this.pushForYou();
  }

  // On the challenger's hub: tell their tabs the challenge they sent has ended.
  async challengeEnded(toId: string, reason: ChallengeEnd): Promise<void> {
    for (const ws of this.openSockets()) this.send(ws, { type: "challengeEnded", toId, reason });
  }

  // A challenge ran out: drop it, and tell the challenger.
  async alarm(): Promise<void> {
    const now = Date.now();
    const expired = this.hub.challenges.filter((c) => c.expiresAt <= now);
    this.hub = { ...this.hub, challenges: liveChallenges(this.hub, now) };
    await this.save();
    this.pushForYou();
    const me = this.owner;
    if (!me) return;
    await Promise.all(expired.map((c) => this.env.PLAYERS.get(this.env.PLAYERS.idFromName(c.fromId)).challengeEnded(me, "expired")));
  }

  // ── Helpers ──

  private learnOwner = async (userId: string): Promise<void> => {
    if (this.owner === userId) return;
    this.owner = userId;
    await this.ctx.storage.put("owner", userId);
  };

  private save = async (): Promise<void> => {
    const { storage } = this.ctx;
    await storage.put("hub", this.hub);
    const at = nextHubAlarm(this.hub);
    if (at === null) await storage.deleteAlarm();
    else await storage.setAlarm(at);
  };

  private pushForYou = (): void => {
    const items = forYouItems(this.hub, Date.now());
    for (const ws of this.openSockets()) this.send(ws, { type: "forYou", items });
  };

  // A closing socket can still be listed for a moment: only OPEN ones count as online.
  private openSockets = (): WebSocket[] => this.ctx.getWebSockets().filter((ws) => ws.readyState === WebSocket.OPEN);

  private send = (ws: WebSocket, msg: HubMessage): void => {
    try {
      ws.send(JSON.stringify(msg));
    } catch {}
  };
}
