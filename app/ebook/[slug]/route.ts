import { NextRequest } from "next/server";

/**
 * The free guides are offline (BAM's decision, 2026-12-15): a review of the three downloads
 * against the course-creation rubric (plans/22-ebooks-rubric-review.md, gitignored) found that
 * the Foundations Preview Ebook and the 3-page guide misstate the papers they cite and that the
 * Baseline Assessment Kit promises a forum and a class that do not exist. Until each guide is
 * rebuilt and passes that review, every slug answers 404 with this plain HTML page: no PDF is
 * streamed, no download is logged, and nothing is fetched from Cloudinary.
 *
 * What stays for the rebuild: `lib/ebook-doc.tsx` and `scripts/build-ebook.tsx` still generate
 * the 3-page PDF on every build, and `lib/ebook-files.ts` still maps slugs to download filenames.
 * The delivery code this replaced (log to download_log, stream the local PDF or redirect to the
 * Cloudinary copy) is in git history at commit 3e835f9 and comes back when the guides do.
 */

// The materials this route served. Kept so the page can name the guide a visitor asked for and
// so the rebuild has the slug registry in one place. The slug itself is never written into the
// page; only these titles are.
const GUIDE_TITLES: Readonly<Record<string, string>> = {
  "foundations-3-page": "The Quick-Start Guide",
  "foundations-preview-ebook": "The Foundations Preview Ebook",
  "baseline-assessment-kit": "The Baseline Assessment Kit",
};

// Route files may only export handlers, so the sentence the tests look for lives here unexported.
const OFFLINE_SENTENCE =
  "is offline while it is rebuilt to the course's review standard: every claim traced to the source it cites.";

function offlinePage(title: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Guide offline for a rebuild | Read Your Body's Data</title>
<style>
  body { margin: 0; font-family: system-ui, sans-serif; background: #f8fafc; color: #0f172a; }
  main { max-width: 36rem; margin: 10vh auto; padding: 2rem 1.25rem; }
  h1 { font-size: 1.5rem; line-height: 1.3; }
  p { font-size: 1rem; line-height: 1.6; }
  a { color: #0e7490; }
  a:focus-visible { outline: 2px solid #0e7490; outline-offset: 2px; }
</style>
</head>
<body>
<main id="main">
<p><strong>FDAC</strong> Read Your Body's Data</p>
<h1>${title} ${OFFLINE_SENTENCE}</h1>
<p>It returns when it passes. Nothing else about the course has changed.</p>
<p><a href="/">Back to the course page</a></p>
<p><a href="/#join-waitlist">Join the list</a> to get an email when the guides return and when enrollment opens.</p>
</main>
</body>
</html>
`;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params;
  const title = GUIDE_TITLES[slug] ?? "This guide";

  return new Response(offlinePage(title), {
    status: 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
