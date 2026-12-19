// The words of PRIVACY & TERMS, one entry per box. Kept apart from the component so they're easy to edit
// (and to show a lawyer). No contact details on purpose: the terms are signed REDLINE · redlineruns.com.

export const TERMS_UPDATED = "December 18, 2026";
export const TERMS_BY = "REDLINE · redlineruns.com";

// A box: its heading, then either a paragraph or a list. **word** is bold.
export type TermsSection = { readonly title: string; readonly text?: string; readonly items?: readonly string[] };

export const TERMS: readonly TermsSection[] = [
  {
    title: "WHAT WE KEEP",
    items: [
      "Your **email**, to send sign-in codes. Codes are stored only as a hash.",
      "Your **driver name**, rank, followers and who you follow.",
      "Your **live races**: the seed, your taps and times, so races can be replayed and checked.",
      "Your **credits**, as a list of wins, losses, repairs and bonuses.",
      "Your **garage**: each car's engine and tire wear.",
      "Names typed on a **Beat My Run** link, with that run.",
    ],
  },
  {
    title: "WHAT WE DON'T",
    items: ["We never store your IP address.", "No passwords. You sign in with a code.", "We don't sell your data or show ads."],
  },
  { title: "COOKIES", text: "One cookie, `rl_session`, keeps you signed in for 30 days. Offline play keeps its wallet and best times on your device only." },
  { title: "WHO HELPS RUN IT", text: "**Cloudflare** hosts the game and its database. **Resend** sends the sign-in emails." },
  { title: "CREDITS", text: "CR is play money. It can't be bought, sold or cashed out, and it can be reset." },
  {
    title: "OPEN MATCHMAKING",
    text: "Open matchmaking includes house crews. If no driver turns up within 15 seconds, a crew driver races you. Crews never race in private matches.",
  },
  {
    title: "FAIR PLAY",
    text: "Every live race is replayed on the server. Runs that don't add up don't count, and accounts that cheat can be removed.",
  },
  {
    title: "NO GUARANTEES",
    text:
      "REDLINE is built on a self-improving engine that keeps evolving how races play. The developers are not responsible for the results of its random functions, network hiccups or race results, or for any real-life money lost, or any illness, condition or aggravation caused by using it. You play at your own risk.",
  },
  {
    title: "DISPUTES",
    text: "Any dispute about REDLINE is settled by binding arbitration, one player at a time, not in court. You give up class actions and jury trials. Kansas law applies.",
  },
];
