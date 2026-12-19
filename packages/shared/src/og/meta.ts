import { roster } from "../cars/roster";
import type { Rank } from "../ranks/ranks";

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

// Every page without its own card: the cover.
export const SITE_META: LinkMeta = {
  title: "REDLINE — Every Shift Counts.",
  description: "Master your launch. Perfect your shifts. Challenge your rivals. Play free in your browser.",
  url: `${SITE_URL}/`,
  image: `${SITE_URL}${COVER_PATH}`,
  imageAlt: "REDLINE: a drag-racing shift game. Every Shift Counts.",
};

const carName = (carId: string): string => roster.find((c) => c.id === carId)?.displayName ?? carId;
const time = (s: number): string => s.toFixed(3);
const slug = (name: string): string => encodeURIComponent(name.toLowerCase());

// "¼ MILE · 100 CR · BEST OF 3" style chips for an invite: the room's terms, as the card prints them.
export type InviteTerms = { readonly distance: string; readonly stake: number };

// /j/48217: someone's private room.
export const inviteMeta = (host: string, code: string, terms: InviteTerms): LinkMeta => ({
  title: `${host} wants a race · REDLINE`,
  description: `${terms.distance} · ${terms.stake} CR. Tap to join room ${code}. No download.`,
  url: `${SITE_URL}/j/${code}`,
  image: `${SITE_URL}/api/og/j/${code}.png`,
  imageAlt: `${host} wants a race on REDLINE: ${terms.distance}, ${terms.stake} CR, room ${code}`,
});

// /bmr/havoc: the run to beat. The time is in the image's address, so a new best gets a new picture
// (platforms cache previews by image address).
export const bestMeta = (owner: string, timeS: number, carId: string): LinkMeta => ({
  title: `${owner}'s best ¼ · ${time(timeS)} · REDLINE`,
  description: `${carName(carId)}. Think you're faster? Beat my run. No account needed.`,
  url: `${SITE_URL}/bmr/${slug(owner)}`,
  image: `${SITE_URL}/api/og/bmr/${slug(owner)}.png?t=${Math.round(timeS * 1000)}`,
  imageAlt: `${owner}'s best quarter mile on REDLINE: ${time(timeS)} seconds in a ${carName(carId)}`,
});

// /p/havoc: a driver's time-slip card. Rank and best are in the image's address for the same reason.
export const profileMeta = (name: string, rank: Rank, bestS: number | null): LinkMeta => ({
  title: `${name} · ${rank} · REDLINE`,
  description: bestS === null ? `Race ${name} on REDLINE. Play free in your browser.` : `Best ¼ ${time(bestS)}. Race ${name} on REDLINE.`,
  url: `${SITE_URL}/p/${slug(name)}`,
  image: `${SITE_URL}/api/og/p/${slug(name)}.png?r=${rank}&t=${bestS === null ? 0 : Math.round(bestS * 1000)}`,
  imageAlt: `${name}'s REDLINE driver card: ${rank}${bestS === null ? "" : `, best quarter mile ${time(bestS)} seconds`}`,
});

// Text safe inside an HTML attribute or element.
export const escapeHtml = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
