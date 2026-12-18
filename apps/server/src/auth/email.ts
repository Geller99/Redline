import type { Secrets } from "../env";

// Getting a login code to the player: emailed through Resend, or, in local dev only, printed in the console.

const RESEND_URL = "https://api.resend.com/emails";
const DEFAULT_FROM = "REDLINE <onboarding@resend.dev>"; // Resend's test sender, until our own domain is set up

export type Delivery = "sent" | "printed" | "failed";

// This machine or your home network (a phone on the same Wi-Fi): localhost, 127.x, 10.x, 192.168.x, 172.16–31.x.
// A real site's address is never one of these.
const isLocalHost = (host: string): boolean =>
  host === "localhost" || /^(127|10)\.\d+\.\d+\.\d+$/.test(host) || /^192\.168\.\d+\.\d+$/.test(host) ||
  /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(host);

// The dev shortcut needs all three: no Resend key, DEV_PRINT_CODES=1 (only .dev.vars sets it),
// and a request from a local address. Production never matches the last two.
const canPrint = (env: Secrets, requestUrl: string): boolean =>
  !env.RESEND_API_KEY && env.DEV_PRINT_CODES === "1" && isLocalHost(new URL(requestUrl).hostname);

export const sendLoginCode = async (env: Secrets, requestUrl: string, email: string, code: string): Promise<Delivery> => {
  if (canPrint(env, requestUrl)) {
    console.log(`[dev] login code for ${email}: ${code}`);
    return "printed";
  }
  if (!env.RESEND_API_KEY) return "failed"; // production without a key: refuse, never print

  try {
    const res = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.EMAIL_FROM ?? DEFAULT_FROM,
        to: [email],
        subject: `${code} is your REDLINE code`,
        text: `Your REDLINE code is ${code}. It expires in 10 minutes.\n\nIf you didn't ask for it, ignore this email.`,
      }),
    });
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed"; // network trouble reaching Resend
  }
};