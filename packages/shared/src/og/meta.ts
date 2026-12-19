
// Link previews: the words (and the image's address) a shared link shows in iMessage, Discord, WhatsApp,
// X, Slack… Crawlers don't run JavaScript, so the Worker writes these into the page's first HTML.
// Pure functions: the Worker fills them from the database, tests check the words.

export const SITE_URL = "https://redlineruns.com";
export const SITE_NAME = "REDLINE";
export const COVER_PATH = "/og-cover.jpg"; // the designed 1200 × 630 cover (OgCover)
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

// The art the per-link cards are drawn on: the same night race, with the left side dark for words.
export const CARD_ART_PATH = "/og-art.jpg";

const time = (s: number): string => s.toFixed(3);
const slug = (name: string): string => encodeURIComponent(name.toLowerCase());

// /j/48217: a private room waiting for you. No numbers, no terms: who, and an invitation.
export const inviteMeta = (host: string, code: string): LinkMeta => ({
  title: `${host} wants a race.`,
  description: "Two cars. One pot. Tap in and line up on REDLINE.",
  url: `${SITE_URL}/j/${code}`,
  image: `${SITE_URL}/api/og/j/${code}.png`,
  imageAlt: `${host} on the line on REDLINE, waiting for you.`,
});

// /bmr/havoc: the run to beat. The time is the only number, and it's in the image's address too,
// so a new best gets a new picture (platforms cache previews by image address).
export const bestMeta = (owner: string, timeS: number): LinkMeta => ({
  title: `${owner} ran a ${time(timeS)}. Your move.`,
  description: "Beat my run on REDLINE. One race. No sign-up.",
  url: `${SITE_URL}/bmr/${slug(owner)}`,
  image: `${SITE_URL}/api/og/bmr/${slug(owner)}.png?t=${Math.round(timeS * 1000)}`,
  imageAlt: `${owner}'s quarter mile on REDLINE: ${time(timeS)} seconds. Beat my run.`,
});

// /p/havoc: a driver, and their best if they have one.
export const profileMeta = (name: string, bestS: number | null): LinkMeta => ({
  title: `${name} on REDLINE`,
  description: bestS === null ? `Line up against ${name}. Two cars. One pot.` : `Best quarter mile: ${time(bestS)}. Line up and prove it.`,
  url: `${SITE_URL}/p/${slug(name)}`,
  image: `${SITE_URL}/api/og/p/${slug(name)}.png?t=${bestS === null ? 0 : Math.round(bestS * 1000)}`,
  imageAlt: `${name} on the line on REDLINE.`,
});

// Text safe inside an HTML attribute or element (the page tags; never the card images, which print entities as text).
export const escapeHtml = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
