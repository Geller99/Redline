
// Link previews: the words (and the image's address) a shared link shows in iMessage, Discord, WhatsApp,
// X, Slack… Crawlers don't run JavaScript, so the Worker writes these into the page's first HTML.
// Pure functions: the Worker fills them from the database, tests check the words.

export const SITE_URL = "https://redlineruns.com";
export const SITE_NAME = "REDLINE";
export const COVER_PATH = "/og/cover.jpg"; // the 1200 × 630 cover: Arancio and white on the night road
export const CARD_W = 1200;
export const CARD_H = 630;

export type LinkMeta = {
  readonly title: string;
  readonly description: string;
  readonly url: string; // the page's own address
  readonly image: string; // absolute https address of the 1200 × 630 picture
  readonly imageAlt: string;
};

// Every page without its own card: the cover (the night-race art, "Two Cars. One Pot").
export const SITE_META: LinkMeta = {
  title: "REDLINE — Two Cars. One Pot.",
  description: "Street drag racing in your browser. Nail the launch, hit every shift, take the pot.",
  url: `${SITE_URL}/`,
  image: `${SITE_URL}${COVER_PATH}`,
  imageAlt: "Two cars side by side on a wet night road: REDLINE, Two Cars. One Pot.",
};

// The art the per-link cards are drawn on: the same night race in ten paint pairs (public/og/art-0…9.jpg),
// the left side dark for words. 0 is the cover's: Arancio and white.
export const PAINTS = 10;
export const cardArtPath = (paint: number): string => `/og/art-${paint}.jpg`;

// A paint from a word (a room code, a name): the same word always gets the same pair.
export const paintOf = (seed: string): number => {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return (h >>> 0) % PAINTS;
};

// A fresh pair for every Beat My Run link sent (the share button adds ?p=).
export const randomPaint = (roll: number = Math.random()): number => Math.min(PAINTS - 1, Math.floor(roll * PAINTS));

// ?p= from a link: a paint, or null when it's missing or junk.
export const parsePaint = (v: string | undefined | null): number | null => {
  const n = v !== undefined && v !== null && /^\d$/.test(v) ? Number(v) : NaN;
  return Number.isInteger(n) && n >= 0 && n < PAINTS ? n : null;
};

const time = (s: number): string => `${s.toFixed(3)}s`; // "6.858s"

// Bumped when the cards' drawing changes: platforms and the edge cache key a picture by its address.
export const CARD_VERSION = 2;
const slug = (name: string): string => encodeURIComponent(name.toLowerCase());

// /j/48217: a private room waiting for you. No numbers, no terms: who, and an invitation.
export const inviteMeta = (host: string, code: string): LinkMeta => ({
  title: `${host} wants a race.`,
  description: "Two cars. One pot. Tap in and line it up on REDLINE.",
  url: `${SITE_URL}/j/${code}`,
  image: `${SITE_URL}/api/og/j/${code}.png?v=${CARD_VERSION}`,
  imageAlt: `${host} on the line on REDLINE, waiting for you.`,
});

// /bmr/havoc?p=3: the run to beat. The time and the paint are in the image's address, so a new best or a
// new share gets a new picture (platforms cache previews by image address). No ?p=: the name's own paint.
export const bestMeta = (owner: string, timeS: number, paint: number | null = null): LinkMeta => ({
  title: `${owner} ran a ${time(timeS)}. Your move.`,
  description: "Beat my run on REDLINE. One race. No sign-up.",
  url: `${SITE_URL}/bmr/${slug(owner)}${paint === null ? "" : `?p=${paint}`}`,
  image: `${SITE_URL}/api/og/bmr/${slug(owner)}.png?t=${Math.round(timeS * 1000)}&p=${paint ?? paintOf(slug(owner))}&v=${CARD_VERSION}`,
  imageAlt: `${owner}'s quarter mile on REDLINE: ${timeS.toFixed(3)} seconds. Beat my run.`,
});

// /p/havoc: a driver, and their best if they have one.
export const profileMeta = (name: string, bestS: number | null): LinkMeta => ({
  title: `${name} on REDLINE`,
  description: bestS === null ? `Line it up against ${name}. Two cars. One pot.` : `Best quarter mile: ${time(bestS)}. Line it up.`,
  url: `${SITE_URL}/p/${slug(name)}`,
  image: `${SITE_URL}/api/og/p/${slug(name)}.png?t=${bestS === null ? 0 : Math.round(bestS * 1000)}&v=${CARD_VERSION}`,
  imageAlt: `${name} on the line on REDLINE.`,
});

// Text safe inside an HTML attribute or element (the page tags; never the card images, which print entities as text).
export const escapeHtml = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
