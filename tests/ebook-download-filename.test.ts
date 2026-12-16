import { describe, expect, it, vi } from "vitest";
import { DOWNLOAD_FILENAMES, downloadFilename } from "@/lib/ebook-files";

/**
 * The slug is the URL and the download_log key; the filename is what the visitor's Downloads
 * folder shows. Until 2026-12-15 the route saved the 3-page guide as "foundations-3-page.pdf",
 * which said nothing about what it was. These tests pin the two apart: the file on disk and the
 * log row keep the slug, the Content-Disposition carries the descriptive name, and the
 * Cloudinary redirects and the 404 path are unchanged.
 */

const logDownload = vi.fn(async () => {});
const readFile = vi.fn<(path: unknown) => Promise<Buffer>>(async () => Buffer.from("%PDF-1.4 test"));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "vitest" }),
}));

// `after` runs its callback once the response is sent; running it inline is enough here.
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
  const req = new Request(`https://fda.witus.online/ebook/${slug}`) as unknown as RouteRequest;
  return GET(req, { params: Promise.resolve({ slug }) });
}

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

describe("GET /ebook/[slug]", () => {
  it("serves the local PDF inline under the descriptive filename", async () => {
    const res = await get("foundations-3-page");

    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    expect(res.headers.get("Content-Disposition")).toBe(
      'inline; filename="read-your-body-data-foundations-3-page-guide.pdf"',
    );
  });

  it("keeps the slug for the file on disk and for the download log", async () => {
    readFile.mockClear();
    logDownload.mockClear();

    await get("foundations-3-page");

    expect(readFile).toHaveBeenCalledTimes(1);
    expect(String(readFile.mock.calls[0][0])).toMatch(/foundations-3-page\.pdf$/);
    expect(logDownload).toHaveBeenCalledWith(expect.objectContaining({ slug: "foundations-3-page" }));
  });

  it("still redirects the Cloudinary-hosted materials", async () => {
    const res = await get("foundations-preview-ebook");

    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toMatch(/^https:\/\/res\.cloudinary\.com\/.+\/foundations-preview-ebook\.pdf$/);
  });

  it("still answers 404 for an unknown slug", async () => {
    const res = await get("not-a-material");

    expect(res.status).toBe(404);
  });
});
