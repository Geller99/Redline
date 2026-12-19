import { DurableObject } from "cloudflare:workers";
import {
  ONLINE_BEAT_MS,
  addBestNotice,
  addChallenge,
  forYouItems,
  liveChallenges,
  loadedHub,
  nextHubAlarm,
  removeChallenge,
  type Challenge,
  type BestNotice,
  type ChallengeEnd,
  type HubMessage,
  type HubState,
  type Presence,
} from "@redline/shared";
import { markOffline, markOnline } from "./db/feed";
import { USER_HEADER } from "./env";

// One PlayerHub per driver: a Durable Object named by their user id (idFromName(userId)).
// It knows if they're online (any of their tabs has its hub socket open), when they were last seen,
// and what's waiting in FOR YOU (challenges, for 60 s each; tries at their best link, for a week). The rules live in @redline/shared (social/player).
// While a socket is open it also keeps the driver's row in D1's online table fresh: that's the FEED's "● ONLINE" count.
// (Cloudflare calls these as class methods, so they stay methods instead of arrow functions.)

export class PlayerHub extends DurableObject<Env> {
  private hub: HubState = loadedHub(undefined);
  private owner: string | null = null; // whose hub this is: learned from the first socket or call

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.hub = loadedHub(await ctx.storage.get<HubState>("hub")); // a hub saved before P6 gains an empty notices list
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
    await this.save(); // counts you online now, and books the next refresh
    return new Response(null, { status: 101, webSocket: client });
  }

  // The browser never needs to say anything on this socket.
  async webSocketMessage(): Promise<void> {}

  // The last open tab closed: seen now, and off the online count.
  async webSocketClose(ws: WebSocket): Promise<void> {
    if (this.openSockets().some((s) => s !== ws)) return;
    this.hub = { ...this.hub, lastSeen: Date.now() };
    if (this.owner) await markOffline(this.env.DB, this.owner);
    await this.save(ws);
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

  // Someone raced this driver's best link (the Worker checked it first). Kept even while they're offline:
  // it's waiting in FOR YOU next time they open the game.
  async bestNotice(ownerId: string, notice: BestNotice): Promise<void> {
    await this.learnOwner(ownerId);
    this.hub = addBestNotice(this.hub, notice, Date.now());
    await this.save();
    this.pushForYou();
  }

  // On the challenger's hub: tell their tabs the challenge they sent has ended.
  async challengeEnded(toId: string, reason: ChallengeEnd): Promise<void> {
    for (const ws of this.openSockets()) this.send(ws, { type: "challengeEnded", toId, reason });
  }

  // Two reasons to wake up: a challenge ran out (drop it, tell the challenger), or it's time to refresh
  // the online row. save() does the refresh and books the next wake-up.
  async alarm(): Promise<void> {
    const now = Date.now();
    const expired = this.hub.challenges.filter((c) => c.expiresAt <= now);
    this.hub = { ...this.hub, challenges: liveChallenges(this.hub, now) };
    await this.save();
    if (expired.length === 0) return; // just the online refresh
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

  // Store the hub; while a socket is open, refresh the online row too. Then book the next wake-up:
  // the next challenge to run out, or the next online refresh, whichever comes first.
  // `closing`: a socket that's on its way out and mustn't count.
  private save = async (closing?: WebSocket): Promise<void> => {
    const { storage } = this.ctx;
    const now = Date.now();
    const online = this.openSockets().some((ws) => ws !== closing);
    await storage.put("hub", this.hub);
    if (online && this.owner) await markOnline(this.env.DB, this.owner, now);
    const wakeups = [nextHubAlarm(this.hub), online ? now + ONLINE_BEAT_MS : null].filter((t): t is number => t !== null);
    if (wakeups.length === 0) await storage.deleteAlarm();
    else await storage.setAlarm(Math.min(...wakeups));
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
