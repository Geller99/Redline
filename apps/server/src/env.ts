// What the Worker can reach. `Env` (DB, ROOMS) is generated from wrangler.jsonc by `npm run types`.
// Secrets are optional on purpose: any of them can be missing, so TS makes every use check first.
export type Secrets = {
  readonly RESEND_API_KEY?: string; // production: wrangler secret put RESEND_API_KEY · local: .dev.vars
  readonly EMAIL_FROM?: string; // "REDLINE <login@shiftredline.com>" once the domain exists
  readonly DEV_PRINT_CODES?: string; // "1" in .dev.vars: print login codes in the console (localhost only)
};

// Hono's settings for this app: the bindings above, plus the signed-in user's id once requireUser has run.
export type AppEnv = {
  Bindings: Env & Secrets;
  Variables: { userId: string };
};

// The Worker tells a room who's connecting with this header. Browsers can't reach a room directly
// (only the Worker can), and the Worker always overwrites it, so it can't be faked.
export const USER_HEADER = "X-Redline-User";