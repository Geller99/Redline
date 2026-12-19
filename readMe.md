# REDLINE · Shift Club

**A top-down drag racing game about one skill: shifting at exactly the right moment.**

**▶ Play it: [redline.geller99.workers.dev](https://redline.geller99.workers.dev)** (desktop or phone, no install)

<p align="center">
  <img src="docs/desktop.png" width="70%" alt="Desktop: race in progress, garage wear ticking down, trackside feed live" />
  &nbsp;
  <img src="docs/phone.png" width="23%" alt="Phone: cars at the line, race club sheet below" />
</p>

You pick one of 72 cars, rev at the line, launch on green and tap to shift as the needle hits redline. Every shift is scored. Perfect shifts give a burst of speed, early ones bog the car down, and late ones bounce off the limiter and wear the engine. A race lasts under ten seconds, and it's won or lost by tenths.

This README is less a manual than a record of the decisions behind the game: what I chose, what I turned down, and why.

---

## Stack

| Layer | Choice | Why |
|---|---|---|
| Simulation | Plain TypeScript in `packages/shared` | One physics engine, run by the browser now and the server later |
| UI | React + Vite | Components and hooks instead of an 82 KB single HTML file |
| Live UI state | Zustand | A 60 fps loop that isn't React can still update React panels |
| Rendering | Canvas 2D, two passes | The world scales to any screen, text stays crisp |
| Audio | Web Audio synth | Engines are synthesized per car, so there are no sound files to ship |
| Tests | Vitest | The economy and the sim are pure functions, so they're easy to test |
| Hosting | Cloudflare Workers | Static site today; API, rooms and database on the same deploy tomorrow |
| Backend *(next)* | Hono + Durable Objects + D1 | One small server per race, SQL for replays and stats |

```
apps/web          React app: components, hooks, canvas renderer, audio
packages/shared   The game itself: physics, AI, cars, economy. No DOM, no React.
```

---

## 1 · From one HTML file to a monorepo

REDLINE started as a single HTML file and went through 19 versions in it. By V19.2 it had 72 cars, a garage, a daily challenge and a wallet, plus CSS from V6, V8, V9, V12, V16 and V19 all overriding each other. It played well, but it couldn't grow. Physics, drawing and state were tangled together, nothing could be tested, and **nothing could be shared with a server**.

That last point decided the architecture. A live race needs a referee, and the referee has to run *exactly* the same physics as the players' browsers. So the game lives in `packages/shared` as plain TypeScript with no browser APIs. The browser imports it to play, and the server will import the same code to judge.

React came along for structure, not for speed: one component per file, state in custom hooks, and `App.tsx` kept to layout only. TypeScript catches the class of bug that single file kept shipping, such as a misspelled field or a number where a string was expected.

---

## 2 · A deterministic physics core

The sim never reads the clock and never calls `Math.random()`. It advances in fixed steps of **1/480 s** and draws all randomness from a seeded generator. The same seed, cars and taps always produce the same race, down to the last bit.

```ts
// packages/shared/src/sim/race.ts: fixed steps, no matter the frame rate
export const advanceRace = (run: RaceRun, untilS: number): void => {
  while (!isRaceOver(run) && (run.tick + 1) * STEP_S <= untilS) {
    run.tick++;
    // apply any taps due by now, let the AI think, step both cars 1/480 s
  }
};
```

A player's whole race is just a list of timestamped inputs:

```ts
// packages/shared/src/sim/inputs.ts
export type RaceInput = { readonly t: number; readonly type: "launch" | "shift" | "nos" | "downshift" };
```

Everything later in this README depends on that one property: replays, the daily challenge, server refereeing and rollback netcode. It's also cheap. A full two-car quarter mile simulates in about **1 ms**, and one 60 fps frame costs about **0.001 ms** of its 16.7 ms budget.

---

## 3 · Tuning the feel

Every number below is a game value, chosen by playing until it felt right, not by copying real cars. They live in [`sim/actions.ts`](packages/shared/src/sim/actions.ts), [`sim/step.ts`](packages/shared/src/sim/step.ts) and [`sim/gearing.ts`](packages/shared/src/sim/gearing.ts).

| Mechanic | Value | Reasoning |
|---|---|---|
| Shift window | 900 rpm wide in 1st, narrowing to 480 rpm by 5th | Later gears ask for more precision |
| Missed shift | Up to **+0.95 s** of dead time, scaled by score | A bad shift should cost the race, not just a little speed |
| Perfect shift | Speed boost equal to the score, fading over ~0.2 s | You *see* the gap jump on track |
| Launch target | RWD 57% · FWD 51% · AWD 69% of redline | Each drivetrain launches differently |
| Wheelspin | RWD ×1 · FWD ×0.75 · AWD ×0.38 | AWD forgives a hot launch; RWD punishes it |
| NOS | 2.8 s, once per race, from 2nd gear | A strategic decision, not a button you mash |
| Heat | +17/s on NOS, +9/s bouncing the limiter, −11/s cooling; overheat at 78 | Abuse has a cost you can watch build up |
| Tiers | Street ×0.88 · Sport ×1.0 · Elite ×1.13 power | 22 / 26 / 24 cars per tier |
| Gearboxes | Manual 0.5 s · auto 0.25 s · DCT 0.1 s | A DCT is faster but no easier: the window is the same |

The core of acceleration is one line where every system meets:

```ts
// packages/shared/src/sim/step.ts
let power = (gear.accel * condition * lowRpm - 0.00055 * speed * speed
  + state.boost * 2.6 + (boosting ? 8.5 : 0)) * traction * bogFactor * hot;
```

Engine condition, the shift boost, NOS, wheelspin, bogging and heat all multiply into the same number. That's why a worn engine, a hot launch and a late shift add up.

---

## 4 · Difficulty: you vs. the window

Difficulty changes two things at once: how wide **your** shift window is, and how precisely the **AI** shifts.

| Difficulty | Your window | AI misses redline by | AI shifts late |
|---|---|---|---|
| Street | 100% | 160–1250 rpm | 16% |
| Sport | 82% | 90–850 rpm | 10% |
| Elite | 68% | 30–500 rpm | 5.5% |
| Underground | 52% | 8–200 rpm | 2% |

I simulated 600 quarter-mile races per cell with three human skill profiles:

| Player | Street | Sport | Elite | Underground |
|---|---|---|---|---|
| Pro | 97% | 89% | 72% | 55% |
| Good | 86% | 62% | 31% | 6% |
| Casual | 33% | 9% | 1% | 0% |

The data said casual players lose a lot. So did reality: my friends and my wife all said the AI was tough. I wanted to make the AI easier, but chose to leave difficulty alone until real data says otherwise. Lifetime win rates per difficulty are now recorded ([`economy/stats.ts`](packages/shared/src/economy/stats.ts)), so the next change will be based on numbers, not a guess.

---

## 5 · The economy: you can't farm it

Credits are play money: you start with 1,000 CR, entries are 25 / 50 / 100 / 250, and you can race one race or a best of 3. The first design paid a flat rate per difficulty. That had an obvious exploit: a good player could sit on Street and collect 1.2× forever, risk-free.

The fix is **form-based odds**. Your payout depends on how you've been doing *at that difficulty*:

```ts
// packages/shared/src/economy/form.ts
export const formRate = (form: Form, difficulty: Difficulty, format: SeriesFormat): number => {
  const chance = seriesWinChance(raceWinChance(form, difficulty), format);
  return clamp((1 + EDGE) / chance, MIN_PAYOUT_RATE, MAX_PAYOUT_RATES[difficulty]);
};
```

- **The ceiling is the old flat rate** (Street 1.2× · Sport 1.5× · Elite 1.9× · Underground 2.5×), so new players lose nothing.
- **Winning shortens your odds** toward a 1.1× floor. A win always pays something.
- **Only the last 20 paid races count**, so form is always current.
- **Bigger stakes weigh more.** A 25 CR race counts a tenth as much as a 250 CR one, so you can't cheaply throw races to fake bad form.
- **Best of 3 is priced as a series.** The chance of winning two of three is p²(3 − 2p).

| Street, 250 CR, win streak | 1 win | 5 wins | 10 wins | 20 wins |
|---|---|---|---|---|
| Offered rate | 1.20× | 1.16× | 1.12× | **1.10×** |

The way to earn more is to race harder difficulties. That's the behavior I want, and the pricing produces it without any rules about who may enter what.

**UX choices on top:** before you enter, the screen says **APPROX PAYOUT ~300**. Once you're in, the exact payout is locked for the whole series. It shows the *total* payout, not profit, because casual players read a bigger number as more exciting. If you go broke, the club gives you 500 CR, so credits are always earned and never bought.

---

## 6 · Wear and tear

Each car in your garage remembers its engine and tire health ([`economy/garage.ts`](packages/shared/src/economy/garage.ts)).

- **Every race costs a toll.** A clean quarter-mile driver hits 75% after about **5 races on tires** and **15 on the engine**. Tires are the consumable; engines last.
- **Driving style costs extra:** wheelspin, NOS and bouncing off the limiter.
- **Below 75%, it hurts.** A worn engine loses up to 23% power, and worn tires lose up to 28% grip in the low gears.
- **The shop:** a rebuild costs 2 CR per engine percent and new tires 0.5 CR per percent. If you're broke, it offers used tires (70% for 5 CR) so you're never stranded.

A detail that mattered: the garage tiles **tick down live on every shift**. The first version billed wear by distance, so most of it landed in the last second, because the shifts all happen in the first third of a race. Now the toll is billed in equal chunks (launch, each upshift, finish) and ends on exactly what the bank charges ([`game/liveWear.ts`](apps/web/src/game/liveWear.ts)).

---

## 7 · UX: eyes on the road

The hardest design problem was where to put the shift button. The old CSS still records every attempt:

| Version | Shift control | Problem |
|---|---|---|
| V6–V8 | `▲ SHIFT` button beside the track | Your eyes leave the cars at the moment that matters |
| V9 | One compact control under the track | Better, still a button you watch |
| V12 | Shift plus a separate NOS trigger | Two targets to aim for |
| **V16** | **Tap anywhere on the track** | Your eyes stay on the race |

V16's comment was literally `/* eyes on the road */`. The whole stage became the shift target: tap, click, Space or ↑. Only NOS and the rare downshift kept small buttons in the corner, where a thumb rests. The RPM bar rides above your car, so the needle and the car are in the same glance.

Other choices that stuck:

- **Noise during the race.** V19 hid the side panels while racing. I brought them back on purpose: the trackside feed reports every shift for both cars, wear tiles flash and drop, the temperature bar climbs. A ten-second race should feel *busy*.
- **The phone is a different layout, not a squeezed one.** Header, track and a bottom sheet. The camera lifts the cars above the sheet so they're never hidden. The track element sits in the same spot in both layouts, so rotating a phone never restarts a race.
- **Small honesty fixes.** The bar reads `G1` at the line and `LAUNCH` only during the countdown. Selects use 16 px text so iOS doesn't zoom in when you tap one.
- **One daily race for everyone.** Same seed, same two Elite cars, same AI. It's comparable because the sim is deterministic ([`economy/daily.ts`](packages/shared/src/economy/daily.ts)).

---

## 8 · React inside a 60 fps game

React re-renders when state changes. A race changes state 480 times a second. The answer is to **keep the race out of React** and let React render only what people actually read.

**The loop lives in a ref, not in state.** `RaceCanvas` starts a `requestAnimationFrame` loop in an effect, and the race itself sits in a `useRef`. React doesn't know it exists.

**Buttons re-render only when they change.** The loop works out the button state every frame, but React only re-renders when something actually changed:

```ts
// apps/web/src/components/RaceCanvas.tsx
const next = controlsFor(run, playerIndex);
setControls((prev) => (sameControls(prev, next) ? prev : next)); // same object back = no re-render
```

That's a handful of renders per race instead of one every frame.

**Zustand connects the loop to the panels.** The trackside feed and the live wear tiles live outside the canvas. Context would re-render every reader on every update, and the loop can't call hooks anyway. A Zustand store solves both: the loop writes with `getState()`, and only components reading that slice re-render.

```ts
// in the loop, outside React
useLiveRace.getState().show(liveWear(run, playerIndex), me.heat);
for (const line of watchRace(feedWatch, run, playerIndex)) useTrackside.getState().post(line);
```

**Smaller patterns:**
- **A `latest` ref** lets the long-lived loop always see the newest props without restarting the race.
- **Changing a `key`** forces a remount, which replays the CSS "−0.8%" drop animation on every hit.
- **The canvas draws in two passes:** the world in fixed 440-unit coordinates scaled to the screen, then text in CSS pixels, so it stays the same size on any device.

---

## 9 · Going online *(live at redlineruns.com)*

V2 is live: accounts (email code, no passwords), private matches, open matchmaking with house crews, ranks from the last 20 live races, a FEED, RANKINGS, Beat My Run links and replays. These were the decisions behind it.

**Cloudflare, and why it isn't a trap.** Each race gets a **Durable Object**: a tiny server created for that one room, placed near the players, holding both WebSockets and running the referee. **D1** (SQLite) stores replays and stats, and **Hono** handles routing. The only Cloudflare-specific piece is the Durable Object, so it's kept as a thin wrapper: the room's rules (lobby, ready timer, tap validation, referee) live in `packages/shared` as pure functions. Moving to Node on another host would mean rewriting about 100 lines of adapter.

**Rollback netcode, not lockstep or streaming.**

| Option | Verdict |
|---|---|
| Lockstep (wait for both players' inputs) | A slow phone freezes both screens. In a 10-second race, that's fatal. |
| Server streams positions | The opponent is always a little in the past and jitters. |
| Predict the opponent with AI | Guesses wrong exactly when it matters. |
| **Rollback** ✓ | Show the opponent from their relayed taps. When a tap arrives late, re-run the sim from just before it. |

Determinism makes rollback cheap and exact. Because a car only changes course when its driver taps (about 6 times a race), corrections are tiny. Simulated:

| Latency | Opponent snaps by |
|---|---|
| 50 ms | ~1 cm |
| 120 ms | 5–10 cm |
| 200 ms | 2–22 cm |

**The rules:**
- A tap that arrives more than **0.5 s** late counts at the moment the server receives it.
- Heartbeats go out 10 times a second. After 0.5 s with nothing heard, the opponent's car **greys out**: no text, no markers, not even in replays. It keeps driving on the taps that did arrive, so skipping NOS or easing off stays a real choice.
- There's no disconnect state; races are too short. **First across wins**, and the server's sim makes it final.
- The margin is shown in meters ("WON BY 3.4 m"), with a slow-motion photo finish when it's under 0.15 s.

**Replays are recipes, not videos.** Seed, cars, distance and both tap logs come to about **1–2 KB** per race. Playing it back just re-runs the sim. **Share Video** records the replay on the player's own device: the share sheet on phones, a download on PC.

**Open matchmaking** puts you in one of 6 queues (car tier × 50 or 100 CR). If no person turns up in 15 s, a **house crew** driver steps in: about 200 named AI drivers in 8 crews, picked near your rank, driven by the same seeded AI on the phone, the server and in replays. Losing to one costs half the stake. Every 5 minutes a cron races the crews against each other, so the strip never sleeps.

**Private matches** are designed to stay out of the way. Turning on **LIVE** shows *Private match* and *Open match*. One reusable dialog handles create and join through a 5-digit code, a QR code or a link. There's a 10-second ready timer, and the result screen has three actions: **LEAVE**, **REMATCH**, **SHARE VIDEO**.

---

## 10 · Money that can become Solana *(designed, not built)*

Live stakes come later. The money code is written against an interface, so the currency is swappable:

```ts
type Amount = { units: bigint; currency: "CR" | "SOL" }; // bigint: no rounding, ever

interface WalletProvider {
  balance(user: UserId): Promise<Amount>;
  hold(user: UserId, amount: Amount): Promise<HoldId>;    // stake locked when the race starts
  settle(hold: HoldId, winner: UserId): Promise<void>;    // pot = stakes − house tax
  release(hold: HoldId): Promise<void>;                   // room cancelled: money back
}
```

Credits go first, as a D1 ledger. A Solana provider (custodial, or on-chain escrow with the replay hash as proof) can be added later without touching game code. Real-money wagering is regulated as gambling in most places, so that step needs legal advice before any code.

---

## 11 · Measuring everything *(next)*

Every visit and race will be logged to D1:
- An anonymous visitor ID.
- Approximate location from Cloudflare (country and city; **IP addresses are never stored**).
- Device type.
- Car, difficulty, result, launch and shift quality, and rage-quits.

Live races are logged by the server, so they can't be faked. This answers the questions that matter: do people come back, which difficulty loses them, and where do they come from.

---

## Roadmap

- [x] Offline game: 72 cars, AI rivals, form odds, garage, daily challenge, deployed
- [x] **L1** Race a friend: rooms, server referee, replays, Share Video
- [x] **L2** Accounts: email codes, driver names, sign out, delete account (bottom of PRIVACY & TERMS)
- [x] **L3** Live wallet: stakes, pot, leave penalty, car wear and repairs
- [x] **L4** Open matchmaking by car tier, with house crews
- [x] **L5** Link previews: cover, favicon, a card per shared link
- [ ] **L6** Solana wallets (needs legal advice first)

## Run it

```bash
npm install
npm run dev                                 # the game at localhost:5173
npm test --workspace packages/shared        # the sim and economy tests
```