import { Hono } from "hono";

// The Worker's API. For now, one route that proves the backend is alive.
// `Env` describes what wrangler.jsonc connects to the Worker (D1, Durable Objects later).
// It comes from worker-configuration.d.ts, which `npm run types` generates, so no import needed.
const app = new Hono<{ Bindings: Env }>();

// GET /api/health → { ok: true, time: "2026-12-17T03:30:00.000Z" }
// `c` is the context: it holds the request and builds the response.
app.get("/api/health", (c) => c.json({ ok: true, time: new Date().toISOString() }));

// Any other /api path gets a JSON 404 instead of the game's HTML page.
// (Non-/api paths never reach this code: Cloudflare serves the game files directly.)
app.notFound((c) => c.json({ error: "not found" }, 404));

// Cloudflare calls the default export for every /api request.
export default app;