import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The free guides are offline for a rebuild (2026-12-15, plans/22-ebooks-rubric-review.md). No
 * page may link to /ebook/ or promise a free download until they return, because the route
 * answers 404 for every slug. The suite runs in the node environment, so it scans source instead
 * of rendering; the patterns match what a visitor would read, not implementation details.
 */
const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf-8");

const PAGES = [
  "components/Hero.tsx",
  "components/SiteHeader.tsx",
  "components/Footer.tsx",
  "components/EbookOffer.tsx",
  "components/FAQ.tsx",
  "app/thanks/page.tsx",
  "app/opengraph-image.tsx",
  "app/page.tsx",
  "app/layout.tsx",
];

describe("no page links to a guide download while the guides are offline", () => {
  for (const file of PAGES) {
    it(`${file} has no /ebook/ href`, () => {
      // A string literal that starts with /ebook/ is a link; a comment naming the route file is not.
      expect(read(file)).not.toMatch(/["'`]\/ebook\//);
    });

    it(`${file} promises no free download`, () => {
      // Saying the guides are offline is allowed; offering one is not.
      const src = read(file);
      expect(src).not.toMatch(/download the free/i);
      expect(src).not.toMatch(/download any of these/i);
      expect(src).not.toMatch(/free downloads?, no email/i);
      expect(src).not.toMatch(/get the free/i);
      expect(src).not.toMatch(/grab the free/i);
      expect(src).not.toMatch(/\(PDF\)/);
    });
  }

  it("the offer block says the guides are being rebuilt and still wraps the sign-up form", () => {
    const src = read("components/EbookOffer.tsx");
    expect(src).toMatch(/rebuil/i);
    expect(src).toMatch(/review standard/i);
    expect(src).toMatch(/\{children\}/);
    expect(src).toMatch(/id="join-waitlist"/);
  });

  it("the FAQ tells the truth about the guides today", () => {
    const src = read("components/FAQ.tsx");
    expect(src).toMatch(/offline/i);
    expect(src).not.toMatch(/Download the Foundations Preview Ebook/);
  });
});
