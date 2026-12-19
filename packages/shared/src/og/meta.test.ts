import { describe, expect, it } from "vitest";
import { SITE_META, SITE_URL, bestMeta, escapeHtml, inviteMeta, profileMeta } from "./meta";

describe("link previews", () => {
  it("the cover is the default for every page", () => {
    expect(SITE_META.title).toBe("REDLINE — Every Shift Counts.");
    expect(SITE_META.image.startsWith("https://")).toBe(true);
  });

  it("an invite names the host, the terms and the room", () => {
    const m = inviteMeta("HAVOC", "48217", { distance: "¼ mile", stake: 100 });
    expect(m.title).toBe("HAVOC wants a race · REDLINE");
    expect(m.description).toBe("¼ mile · 100 CR. Tap to join room 48217. No download.");
    expect(m.url).toBe(`${SITE_URL}/j/48217`);
    expect(m.image).toBe(`${SITE_URL}/api/og/j/48217.png`);
  });

  it("a Beat My Run link: lower-case address, and a new best is a new picture", () => {
    const m = bestMeta("Havoc", 6.412, "corvette-z06");
    expect(m.url).toBe(`${SITE_URL}/bmr/havoc`);
    expect(m.title).toBe("Havoc's best ¼ · 6.412 · REDLINE");
    expect(m.description).toContain("Corvette Z06");
    expect(bestMeta("Havoc", 6.39, "corvette-z06").image).not.toBe(m.image);
  });

  it("a profile with and without a time", () => {
    expect(profileMeta("Jay", "KINGPIN", 6.38).description).toBe("Best ¼ 6.380. Race Jay on REDLINE.");
    expect(profileMeta("Jay", "ROOKIE", null).image).toBe(`${SITE_URL}/api/og/p/jay.png?r=ROOKIE&t=0`);
  });

  it("escapes what goes into HTML", () => {
    expect(escapeHtml(`<b>"A" & 'B'</b>`)).toBe("&lt;b&gt;&quot;A&quot; &amp; &#39;B&#39;&lt;/b&gt;");
  });
});
