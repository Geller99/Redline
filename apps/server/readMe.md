# REDLINE Backend

How the live backend is built, where each piece lives, and why we chose it.

Live at **https://redline.geller99.workers.dev**

---

## The short version

REDLINE's backend is one program that runs on Cloudflare's servers: a **Worker**.
Nobody rents a server, installs Node or keeps a process alive. `npm run deploy` uploads the code, and Cloudflare runs it in the data center nearest each player.

It has three parts:

| Part | What it is | Lives in |
|---|---|---|
| **Worker** | The front door. Serves the game and the `/api/*` routes (Hono) | `apps/server/src/index.ts` |
| **RaceRoom** | A Durable Object: one live instance per room code. Holds both sockets and runs the room | `apps/server/src/RaceRoom.ts` |
| **D1** | Cloudflare's hosted SQLite. Live credits and car wear | `apps/server/migrations/`, `apps/server/src/db.ts` |

The game rules don't live in any of those. They live in `packages/shared`, which knows nothing about Cloudflare.

```
phone ──HTTP──▶ Worker (Hono) ──▶ game files (apps/web/dist)
   │                │
   └──WebSocket────▶ RaceRoom "48217" ──▶ stepRoom() from packages/shared
                          │
                          └──▶ D1: credits, car wear
```

---

## Repo layout

```
packages/shared   deterministic sim, cars, economy, live room rules, tests (Vitest)
apps/web          React + Vite + Zustand: the game
apps/server       Cloudflare Worker + Hono + Durable Object + D1
```

npm workspaces tie them together, so the server and the web app both import the same rules from `shared`.

---

## Decisions, and why

### Why Cloudflare Workers instead of an Express server

- **No server to run.** There's no box to patch or restart, and a crashed process doesn't take the game down.
- **Rooms need memory.** A live race needs one place that holds both players' sockets and the room state. Durable Objects give us exactly that: one object per room code, reached from anywhere with `idFromName(code)`. Building this ourselves would take a Node server, Redis and sticky sessions.
- **Cheap at our size.** The free and low tiers cover a game that is just starting out.
- **One deploy for everything.** The game files and the API ship together in one `wrangler deploy`.

### Why Hono

Hono is a small router, like Express, that runs on Workers. Express can't, because it depends on Node's HTTP server.
Routes look the same: `app.get("/api/health", ...)`. If we ever move to Node, Hono runs there too.

### Why the rules live in `packages/shared`

`stepRoom(room, event, now)` in `packages/shared/src/live/room.ts` is a **pure function**: it takes the room, an event and the time, and returns the new room plus the messages to send.

- **Testable.** `room.test.ts` runs the whole room lifecycle with no server and no sockets: joins, quits, forfeits, rematches, timeouts.
- **Portable.** `RaceRoom.ts` is a thin shell: it receives socket messages, calls `stepRoom`, saves the result, sends what comes out and sets the next alarm. Swapping Cloudflare for Node means rewriting that shell, not the game.

### Why D1 and not just Durable Object storage

A room disappears when it closes. Credits and car wear must outlive it, and a player's wallet is shared across all their rooms. So D1 holds those, and RaceRoom writes to it as **deltas** (`credits = credits + ?`) rather than overwriting totals, so two rooms can't clobber each other.

### Why the server replays the race

Each player's client runs the race locally and sends only its **taps** (launch, shift, NOS) with timestamps. The sim is deterministic: fixed 1/480 s steps and a seeded RNG, so the same taps always give the same race.
The server replays both input logs through the same sim and decides who won (`referee.ts`: `acceptTap`, `judge`). A client can't just claim "I won"; it can only send taps.

### Why rollback on the client

The opponent's taps arrive late over the network. The client draws them as they land and re-simulates from the tap time (`withRemoteTaps`), so the rival's car looks right without waiting on the network.

### Clock sync

On connect the client sends 5 pings, and the server answers with its time. The client uses that to agree with the server on when the race starts (`serverNow`). This is the only thing pings are for.

---

## Room lifecycle

Phases: `waiting → lobby → racing → result`

| Phase | What happens | Timer |
|---|---|---|
| **waiting** | Host made the room and shares the code/link | Closes after **60 s** if nobody joins |
| **lobby** | Both in, stakes shown | **10 s**, or sooner once both are ready |
| **racing** | 3-2-1, then the race (6–7 s typical) | Hard cap: countdown + 60 s |
| **result** | Both drivers, money line, rematch | Closes after **60 s** if nobody rematches |

`nextAlarm(room)` tells the Durable Object when to wake up next. Alarms drive every timeout, so nothing polls.

### Quitting and forfeits

- **During a race**, any of these counts as a quit, with an instant forfeit:
  - a socket close;
  - LEAVE;
  - **3 s without a heartbeat**. The client sends a `beat` 10× a second while racing, and 3 s of silence means they stopped playing.
- A quitter gets no time and no pay. The player still there wins the pot. If both quit, both get their stake back.
- **Leaving during the lobby** costs half your stake, which goes to the other player.
- **Host leaves:** the room closes for both (`host_left`).
- **Guest leaves:** the host goes back to `waiting` with a fresh 60 s and can share the link again.

### Rematch

- Each player's rematch offer shows on the other's name row (`PlayerView.rematch`).
- Both offer → the next race starts immediately, with the same cars and no lobby.
- Declining or cancelling = leaving the room.

---

## Money

- Every live wallet starts at **1,000 CR**. Hitting zero refills it to **500 CR**.
- Stakes are on from the first race. The winner takes the pot minus a **5% house tax**.
- Offline cars are always 100%. **Live cars wear**, and their engine and tire health sits in D1 per player per car.
- There is no real money yet. Real-money wagering needs legal advice before it's built.
- **House crews** are users with a `crew` tag. They hold CR like anyone. A person who loses to one gets half the stake back.
  Broke crew drivers get +100 CR once a day (the cron). Crews never race in private matches.

---

## Identity

Email sign-in: a 6-digit code (stored only as a hash), then a driver name for new accounts. The session is an
HttpOnly cookie (`rl_session`, 30 days); only its hash is stored. `POST /api/auth/signout` ends this browser's session.
`DELETE /api/auth/me { name }` deletes the account: typing the driver name is the confirmation, every table that
belongs to the user goes with it (ON DELETE CASCADE), and races they drove stay for the other driver without a name.
In the game, DELETE ACCOUNT is only at the bottom of PRIVACY & TERMS.

## Open matchmaking

One `Matchmaker` Durable Object (`idFromName("global")`) holds the 6 queues (tier × 50/100 CR). `POST /api/match`
joins one; a person already waiting gets a room with you at once. After 15 s its alarm seats a crew driver near your
rank in a fresh open room. The phone polls `GET /api/match` each second until it has a code, then joins like any room.
The queue rules are pure functions in `packages/shared/src/open/queues.ts`; the crews are in `open/crew.ts`.

The cron (`triggers.crons`, every 5 minutes, `src/crew/shift.ts`) seeds the crews if needed, tops up the broke ones
and races 2–8 crew pairs, saved like live races so they feed ON THE STRIP and RANKINGS.

---

## Local dev vs production

| | Dev | Production |
|---|---|---|
| Worker | `wrangler dev` on `127.0.0.1:8787` | Cloudflare |
| Game | Vite dev server; proxies `/api` (and WebSockets) to 8787 | Static files served by the Worker |
| D1 | Local SQLite copy | Remote `redline` database |

The frontend always calls relative `/api/...` paths, so there are no hardcoded addresses. In dev the Vite proxy forwards them; in production they're already on the same domain.

`wrangler.jsonc` sets `run_worker_first: ["/api/*"]`: API calls hit the Worker, and everything else is a static file.

### Commands

```bash
npm run dev:server                   # Worker + RaceRoom + local D1
npm run deploy                       # build web, upload everything
cd apps/server && npx wrangler d1 migrations apply redline --remote   # new tables in prod
cd apps/server && npx wrangler tail  # live server logs
cd apps/server && npx wrangler dev --test-scheduled   # then open /__scheduled to run the crews' cron once
```

---

## Security notes

- Secrets never go in code: `wrangler secret put` for production, `.dev.vars` locally (gitignored).
- Only `VITE_` variables reach the browser, and anything there is public.
- We never store IP addresses.
- **Known exploit, to fix before real money:** the 0.5 s late-tap window (`LATE_TAP_S`) lets a modified client send a "perfect" tap after the fact.

---

## Not built yet

- Tracking layer (no IPs)
- Solana wallets

## Link previews

`index.html` carries the cover's Open Graph and X tags (crawlers don't run JavaScript). Shared links go through the
Worker first (`run_worker_first`): `/j/CODE`, `/bmr/name` and `/p/name` get the game's own `index.html` with that
link's tags written in by `HTMLRewriter` (`src/og/meta.ts`, words in `packages/shared/src/og/meta.ts`). Their pictures
are drawn at `/api/og/{j,bmr,p}/….png` with workers-og (satori + resvg), Inter and JetBrains Mono from Google Fonts,
and kept in the edge cache. A new best or rank is a new image address, so platforms don't show a stale card.
Check a link with the Facebook Sharing Debugger, LinkedIn Post Inspector, Telegram's @WebpageBot, or by sending it to
yourself on WhatsApp, iMessage and Discord.

## Domain

The game lives at **redlineruns.com** (also `redline.geller99.workers.dev`), attached to this Worker in the
Cloudflare dashboard. Login emails come from `login@redlineruns.com` (verified in Resend, `EMAIL_FROM` in wrangler.jsonc).

---

## Moving off Cloudflare later

The Cloudflare-specific code is three files: `index.ts` (routes), `RaceRoom.ts` (sockets + storage + alarms) and `db.ts` (D1 queries).
Node + Express/Hono + Postgres + Redis would replace those three. `packages/shared` and the whole web app stay as they are.