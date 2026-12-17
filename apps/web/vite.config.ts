import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // Dev only. The game runs on Vite (5173) and the API on Wrangler (8787).
    // Requests to /api from the game are forwarded to Wrangler, so the game's code can
    // always just call "/api/...": the same as production, where both share one address.
    proxy: {
      // 127.0.0.1, not localhost: the same IPv4 address Wrangler listens on (see wrangler.jsonc "dev").
      // ws: true forwards WebSocket connections too (the live rooms).
      "/api": { target: "http://127.0.0.1:8787", ws: true },
    },
  },
});