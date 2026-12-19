import { describe, expect, it } from "vitest";
import { PAINTS, SITE_META, SITE_URL, bestMeta, escapeHtml, inviteMeta, paintOf, parsePaint, profileMeta, randomPaint } from "./meta";

describe("link previews", () => {
  it("the cover is the default for every page", () => {
    expect(SITE_META.title).toBe("REDLINE — Two Cars. One Pot.");
    expect(SITE_META.image).toBe(`${SITE_URL}/og/cover.jpg`);
  });

  it("an invite: who, and an invitation; no numbers", () => {
    const m = inviteMeta("HAVOC", "48217");
    expect(m.title).toBe("HAVOC wants a race.");
    expect(m.description).not.toMatch(/\d/);
    expect(m.url).toBe(`${SITE_URL}/j/48217`);
  });

  it("Beat My Run: the time is the only number; a new best is a new picture", () => {
    const m = bestMeta("Vettel", 7.198);
    expect(m.title).toBe("Vettel ran a 7.198s. Your move.");
    expect(m.description).toBe("Beat my run on REDLINE. One race. No sign-up.");
    expect(m.url).toBe(`${SITE_URL}/bmr/vettel`);
    expect(bestMeta("Vettel", 7.1).image).not.toBe(m.image);
  });

  it("a profile with and without a time", () => {
    expect(profileMeta("Jay", 6.38).description).toBe("Best quarter mile: 6.380s. Line it up.");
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
  it("paints: a shared link carries its own pair; without one the name picks it", () => {
    expect(bestMeta("Vettel", 7.198, 4).url).toBe(`${SITE_URL}/bmr/vettel?p=4`);
    expect(bestMeta("Vettel", 7.198, 4).image).toMatch(/&p=4&v=\d+$/);
    expect(bestMeta("Vettel", 7.198).image).toMatch(new RegExp(`&p=${paintOf("vettel")}&v=\\d+$`));
    expect(bestMeta("Vettel", 7.198, 1).image).not.toBe(bestMeta("Vettel", 7.198, 2).image);
    expect(randomPaint(0)).toBe(0);
    expect(randomPaint(0.9999)).toBe(PAINTS - 1);
    expect([parsePaint("3"), parsePaint("12"), parsePaint("x"), parsePaint(undefined)]).toEqual([3, null, null, null]);
  });
});
