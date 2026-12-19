import { describe, expect, it } from "vitest";
import { SITE_META, SITE_URL, bestMeta, escapeHtml, inviteMeta, profileMeta } from "./meta";

describe("link previews", () => {
  it("the cover is the default for every page", () => {
    expect(SITE_META.title).toBe("REDLINE — Two Cars. One Pot.");
    expect(SITE_META.image).toBe(`${SITE_URL}/og-cover.jpg`);
  });

  it("an invite: who, and an invitation; no numbers", () => {
    const m = inviteMeta("HAVOC", "48217");
    expect(m.title).toBe("HAVOC wants a race.");
    expect(m.description).not.toMatch(/\d/);
    expect(m.url).toBe(`${SITE_URL}/j/48217`);
  });

  it("Beat My Run: the time is the only number; a new best is a new picture", () => {
    const m = bestMeta("Vettel", 7.198);
    expect(m.title).toBe("Vettel ran a 7.198. Your move.");
    expect(m.description).toBe("Beat my run on REDLINE. One race. No sign-up.");
    expect(m.url).toBe(`${SITE_URL}/bmr/vettel`);
    expect(bestMeta("Vettel", 7.1).image).not.toBe(m.image);
  });

  it("a profile with and without a time", () => {
    expect(profileMeta("Jay", 6.38).description).toBe("Best quarter mile: 6.380. Line up and prove it.");
    expect(profileMeta("Jay", null).description).not.toMatch(/\d/);
  });

  it("no HTML entities in any preview text", () => {
    for (const m of [SITE_META, inviteMeta("HAVOC", "48217"), bestMeta("Vettel", 7.198), profileMeta("Jay", null)]) {
      expect(`${m.title} ${m.description}`).not.toMatch(/&\w+;/);
    }
  });

  it("escapes what goes into HTML", () => {
    expect(escapeHtml(`<b>"A" & 'B'</b>`)).toBe("&lt;b&gt;&quot;A&quot; &amp; &#39;B&#39;&lt;/b&gt;");
  });
});
