/**
 * /sitemap-jobs.xml: one URL per role that is open right now.
 *
 * Open role pages are meant to be indexed (they carry JobPosting structured
 * data and no robots tag); closed, paused and unavailable roles are
 * `noindex` on the page itself and never listed here.
 *
 * The input is the job board's own list (`listPublicPositions`), so a role is
 * in the sitemap exactly when it is on the board: active, public, not a QA
 * fixture, its organisation publishable, its text clear of the
 * protected-attribute detector, complete, and not a demo workspace's. On top
 * of that, a role whose closing date has passed is left out, because its page
 * no longer takes applications. Each URL is the canonical slug the role page
 * serves (`buildJobSlug`), so no listed URL redirects.
 */
import { buildJobSlug } from "@/lib/marketing/job-slug";
import {
  SITEMAP_CONTENT_TYPE,
  type SitemapEntry,
  buildUrlsetXml,
  toLastmod,
} from "@/lib/seo/index-config";

export type SitemapJob = {
  id: string;
  title: string;
  location: string | null;
  published_at: string | null;
  updated_at?: string | null;
  application_deadline?: string | null;
};

/**
 * True once the closing date has passed. Same rule as the role page
 * (`getPublicPosition`): the role is open until the end of that day.
 */
export function deadlinePassed(deadline: string | null | undefined, now: Date): boolean {
  const d = (deadline ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const end = new Date(`${d}T23:59:59`);
  return !Number.isNaN(end.getTime()) && end < now;
}

/** Sitemap rows for the roles that are open at `now`, newest change first. */
export function collectJobEntries(jobs: readonly SitemapJob[], now: Date): SitemapEntry[] {
  const seen = new Set<string>();
  const entries: SitemapEntry[] = [];
  for (const job of jobs) {
    if (!job?.id || !job.title) continue;
    if (deadlinePassed(job.application_deadline, now)) continue;
    const path = `/jobs/${buildJobSlug(job)}`;
    if (seen.has(path)) continue;
    seen.add(path);
    // The row's own last change; the publish date when that is missing.
    // Never "today": a lastmod that always moves is ignored by crawlers.
    entries.push({ path, lastmod: toLastmod(job.updated_at) ?? toLastmod(job.published_at) });
  }
  return entries;
}

export function buildJobsSitemapXml(jobs: readonly SitemapJob[], now: Date): string {
  return buildUrlsetXml(collectJobEntries(jobs, now));
}

/** Newest lastmod across the open roles, for the sitemap index; undefined when none. */
export function newestJobLastmod(jobs: readonly SitemapJob[], now: Date): string | undefined {
  return collectJobEntries(jobs, now)
    .map((e) => e.lastmod)
    .filter((d): d is string => !!d)
    .sort((a, b) => Date.parse(a) - Date.parse(b))
    .at(-1);
}

/**
 * The HTTP response for /sitemap-jobs.xml. A failed read answers 503 with
 * Retry-After rather than an empty urlset: an empty sitemap tells crawlers
 * every role is gone, a 503 tells them to come back.
 */
export async function jobsSitemapResponse(
  load: () => Promise<readonly SitemapJob[]>,
  now: Date = new Date(),
): Promise<Response> {
  let jobs: readonly SitemapJob[];
  try {
    jobs = await load();
  } catch (error) {
    console.error("sitemap-jobs: could not read open roles", error);
    return new Response("Job sitemap temporarily unavailable.", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Retry-After": "600",
        "Cache-Control": "no-store",
      },
    });
  }
  return new Response(buildJobsSitemapXml(jobs, now), {
    headers: {
      "Content-Type": SITEMAP_CONTENT_TYPE,
      // Roles open and close during the day; a shorter cache than the static
      // children keeps a closed role from lingering in the sitemap.
      "Cache-Control": "public, max-age=900",
    },
  });
}
