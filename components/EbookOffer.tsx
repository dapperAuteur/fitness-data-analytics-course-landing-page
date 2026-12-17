import { Bell, BookOpen } from "lucide-react";
import type { ReactNode } from "react";

/**
 * The sign-up block. Until 2026-12-15 it also listed three free downloads (the Quick-Start Guide,
 * the Foundations Preview Ebook and the Baseline Assessment Kit). A review against the course's
 * rubric (plans/22-ebooks-rubric-review.md) found the first two misstate the papers they cite, so
 * all three are offline while they are rebuilt, and the download cards are replaced by this
 * notice. The slugs and titles live in app/ebook/[slug]/route.ts for the rebuild.
 */
export function EbookOffer({ children }: { children: ReactNode }) {
  return (
    <section
      id="join-waitlist"
      aria-labelledby="ebook-heading"
      className="bg-gradient-to-br from-cyan-700 via-sky-700 to-blue-800 py-20 text-white"
    >
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr] lg:items-start">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-cyan-900/60 px-3 py-1 text-sm font-medium ring-1 ring-cyan-300/40">
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              Free guides: back after review
            </p>
            <h2 id="ebook-heading" className="mt-4 text-3xl font-bold sm:text-4xl">
              The free guides are being rebuilt
            </h2>
            <p className="mt-4 text-lg text-cyan-50">
              The Quick-Start Guide, the Foundations Preview Ebook and the Baseline Assessment Kit
              are offline while we rebuild them to the course&apos;s review standard: every claim
              traced to the source it cites. They return when they pass.
            </p>
            <p className="mt-4 text-lg text-cyan-50">
              Join the list and we will tell you when they are back, and when enrollment opens.
            </p>
          </div>

          <div className="rounded-3xl bg-white p-6 text-slate-900 shadow-2xl sm:p-8">
            <p className="inline-flex items-center gap-2 rounded-full bg-cyan-50 px-3 py-1 text-sm font-semibold text-cyan-800">
              <Bell className="h-4 w-4" aria-hidden="true" />
              Course enrollment notifications
            </p>
            <p className="mt-3 text-sm text-slate-700">
              Want an email when enrollment opens and when the free guides return? Add your details
              below. We will only email about the course, never share your data.
            </p>
            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
