/**
 * Download filenames by slug.
 *
 * The slug is the URL segment and the download_log key, and it stays short and stable. The
 * filename is what a visitor sees in their Downloads folder, so it names the product and the
 * document: "foundations-3-page.pdf" said nothing about what it was (BAM, 2026-12-15).
 *
 * Only the locally served PDFs need an entry; the Cloudinary-hosted materials are redirects, so
 * their filename is whatever Cloudinary sends. A slug with no entry falls back to "<slug>.pdf".
 */
export const DOWNLOAD_FILENAMES: Readonly<Record<string, string>> = {
  "foundations-3-page": "read-your-body-data-foundations-3-page-guide.pdf",
};

export function downloadFilename(slug: string): string {
  return DOWNLOAD_FILENAMES[slug] ?? `${slug}.pdf`;
}
