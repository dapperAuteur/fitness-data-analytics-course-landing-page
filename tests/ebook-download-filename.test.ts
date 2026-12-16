import { describe, expect, it, vi } from "vitest";
import { DOWNLOAD_FILENAMES, downloadFilename } from "@/lib/ebook-files";

/**
 * Two things are pinned here.
 *
 * 1. `downloadFilename` (lib/ebook-files.ts): the slug is the URL and the download_log key; the
 *    filename is what the visitor's Downloads folder shows. The map is unchanged and unused by
 *    the route today, and is used again when the guides return.
 *
 * 2. The route itself: since 2026-12-15 the free guides are offline for a rebuild to the course's
 *    review standard (plans/22-ebooks-rubric-review.md). Every slug, local, Cloudinary-hosted or
 *    unknown, answers 404 with a plain HTML page. No PDF bytes, no redirect to Cloudinary, no
 *    download logged, nothing read from disk, nothing fetched.
 */

const logDownload = vi.fn(async () => {});
const readFile = vi.fn<(path: unknown) => Promise<Buffer>>(async () => Buffer.from("%PDF-1.4 test"));
const fetchSpy = vi.fn();

vi.stubGlobal("fetch", fetchSpy);

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "vitest" }),
}));

vi.mock("next/server", () => ({
  after: (fn: () => unknown) => {
    void fn();
  },
  NextRequest: class {},
}));

vi.mock("@/lib/db-safe", () => ({ logDownload }));
vi.mock("node:fs/promises", () => ({ readFile }));

const { GET } = await import("@/app/ebook/[slug]/route");

type RouteRequest = Parameters<typeof GET>[0];

function get(slug: string) {
  const req = new Request(`https://fdac.witus.online/ebook/${slug}`) as unknown as RouteRequest;
  return GET(req, { params: Promise.resolve({ slug }) });
}

const OFFLINE = /offline while it is rebuilt/;

describe("downloadFilename", () => {
  it("names the 3-page guide after the product and the document", () => {
    expect(downloadFilename("foundations-3-page")).toBe(
      "read-your-body-data-foundations-3-page-guide.pdf",
    );
  });

  it("falls back to <slug>.pdf for a slug with no entry", () => {
    expect(downloadFilename("some-future-guide")).toBe("some-future-guide.pdf");
  });

  it("only maps to names that are safe inside a quoted Content-Disposition", () => {
    for (const name of Object.values(DOWNLOAD_FILENAMES)) {
      expect(name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*\.pdf$/);
    }
  });
});

describe("GET /ebook/[slug] while the guides are offline", () => {
  const slugs = [
    ["the local 3-page guide", "foundations-3-page"],
    ["the Cloudinary-hosted preview ebook", "foundations-preview-ebook"],
    ["the Cloudinary-hosted assessment kit", "baseline-assessment-kit"],
    ["an unknown slug", "not-a-material"],
  ] as const;

  for (const [label, slug] of slugs) {
    it(`answers 404 with the offline HTML page for ${label}`, async () => {
      const res = await get(slug);
      const body = await res.text();

      expect(res.status).toBe(404);
      expect(res.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
      expect(res.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
      expect(body).toMatch(/^<!doctype html>/i);
      expect(body).toMatch(OFFLINE);
      expect(body).toMatch(/href="\/"/);
      expect(body).toMatch(/href="\/#join-waitlist"/);
    });

    it(`sends no PDF, no redirect and no Cloudinary link for ${label}`, async () => {
      const res = await get(slug);
      const body = await res.text();

      expect(res.status).not.toBe(200);
      expect(res.status).not.toBe(302);
      expect(res.headers.get("Location")).toBeNull();
      expect(res.headers.get("Content-Disposition")).toBeNull();
      expect(body.startsWith("%PDF")).toBe(false);
      expect(body).not.toMatch(/cloudinary/i);
      expect(body).not.toMatch(/\.pdf/);
    });
  }

  it("names the guide the visitor asked for, never the raw slug", async () => {
    const body = await (await get("foundations-3-page")).text();
    expect(body).toContain("The Quick-Start Guide");
    expect(body).not.toContain("foundations-3-page");

    const unknown = await (await get("<script>alert(1)</script>")).text();
    expect(unknown).toContain("This guide");
    expect(unknown).not.toContain("<script>");
  });

  it("does not read the disk, log a download that did not happen, or fetch anything", async () => {
    readFile.mockClear();
    logDownload.mockClear();
    fetchSpy.mockClear();

    for (const [, slug] of slugs) {
      await get(slug);
    }

    expect(readFile).not.toHaveBeenCalled();
    expect(logDownload).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("loads no external asset on the offline page", async () => {
    const body = await (await get("baseline-assessment-kit")).text();
    expect(body).not.toMatch(/<script/i);
    expect(body).not.toMatch(/<link/i);
    expect(body).not.toMatch(/src=/i);
    expect(body).not.toMatch(/https?:\/\//);
  });
});
