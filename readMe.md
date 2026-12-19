# REDLINE Runs

As a drag racing enthusiast and automotive tech, I wanted to build something ridiculously easy to pick up and even easier to talk trash over.

So I launched REDLINE Runs. Within 24 hours, my friends had already clocked 200 races.

Turns out getting gapped by someone you know is a surprisingly effective retention strategy.

**[Play REDLINE Runs](https://redlineruns.com)** · Free in your browser on desktop or mobile.

## V2 is live

Pick your car, master its shift pattern, and challenge a friend to a live, head-to-head race. Or jump into open matchmaking and work your way up to **Most Wanted**.

If nobody bites in 20 seconds, you might meet NIGHTSHIFT. They’re one of eight mystery crews with 200 AI drivers between them, each with a favorite car and questionable intentions. They race each other around the clock, generating data for testing and future training.

Win convincingly? **Gap Cam** makes sure there’s evidence.

Feeling particularly disrespectful? Send someone a **Beat My Run** link and let them spend the next 20 minutes trying to shave off 0.03 seconds.

Friendships were considerably safer in V1.

## How to race

1. **Stage.** Pick a car and tap the track to start the countdown.
2. **Launch.** Watch the RPM bar above your car. Tap when the needle hits the green zone to lock your launch. The car takes off on green.
3. **Shift.** Tap each time the needle reaches the green zone. The window gets tighter in higher gears.
4. **Use NOS.** You get one shot from second gear onward. Watch your engine temperature.

| Action | Mouse or touch | Keyboard |
| --- | --- | --- |
| Start, lock launch, shift up | Click or tap the track | `Space` or `↑` |
| Recover from an early shift | Tap Downshift when it appears | `↓` |
| Fire NOS | Tap NOS | `N` |

## Technologies & architecture

### Backend · Cloudflare

**Cloudflare Workers** serves the game and runs the Hono API. **Durable Objects** coordinate matchmaking and player presence. Each race room gets its own object to manage both WebSocket connections and validate inputs, giving each race a single source of truth.

**D1** stores results, replays, and driver stats. **Cron Triggers** run crew races every five minutes.

### Frontend · React, TypeScript & Canvas

React handles menus and controls. Canvas renders the race in a separate animation loop, keeping per-frame updates out of React.

The browser and server share a deterministic TypeScript simulation. Both can reconstruct a race from timed inputs, so the client can correct late shifts without stalling and replay races with the same code.

## Run locally

```sh
npm install
npm run dev
```

Open [localhost:5173](http://localhost:5173). For the multiplayer server, run `npm run dev:server` in a second terminal.
