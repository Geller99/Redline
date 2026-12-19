import type { Context } from "hono";
import type { LinkMeta } from "@redline/shared";
import type { AppEnv } from "../env";

// A shared link's page: the game's own index.html, with that link's preview tags written in before it
// leaves the Worker. Crawlers (iMessage, Discord, WhatsApp, X…) read only this first HTML; people get
// the same page and the game starts as usual. The static tags in index.html are the cover's, as fallback.

// Sets the content="" of each tag that matches.
const content = (value: string): HTMLRewriterElementContentHandlers => ({
  element: (el) => {
    el.setAttribute("content", value);
  },
});

export const pageWithMeta = async (c: Context<AppEnv>, meta: LinkMeta): Promise<Response> => {
  const index = await c.env.ASSETS.fetch(new Request(new URL("/", c.req.url))); // the SPA's index.html
  const page = new HTMLRewriter()
    .on("title", { element: (el) => void el.setInnerContent(meta.title) })
    .on('meta[name="description"]', content(meta.description))
    .on('meta[property="og:title"]', content(meta.title))
    .on('meta[property="og:description"]', content(meta.description))
    .on('meta[property="og:url"]', content(meta.url))
    .on('meta[property="og:image"]', content(meta.image))
    .on('meta[property="og:image:alt"]', content(meta.imageAlt))
    .on('meta[name="twitter:title"]', content(meta.title))
    .on('meta[name="twitter:description"]', content(meta.description))
    .on('meta[name="twitter:image"]', content(meta.image))
    .on('meta[name="twitter:image:alt"]', content(meta.imageAlt))
    .transform(index);
  // Personal pages: platforms may cache them, browsers shouldn't hold them long.
  const headers = new Headers(page.headers);
  headers.set("cache-control", "public, max-age=300");
  return new Response(page.body, { status: 200, headers });
};
