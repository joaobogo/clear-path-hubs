import * as React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Rss, ExternalLink, ArrowRight } from "lucide-react";

import { noindexMarketingHead } from "@/lib/marketing/noindex-head";
import { useRevealOnView } from "@/lib/motion/use-motion";
import { SiteShell, PublicPage, PublicSection } from "@/components/marketing/site-shell";
import { AgentRunsPreview } from "@/components/marketing/product-preview/agent-runs-preview";
import { IntelligencePreview } from "@/components/marketing/product-preview/intelligence-preview";
import { LifecyclePreview } from "@/components/marketing/product-preview/lifecycle-preview";
import { DecisionWorkspacePreview } from "@/components/marketing/product-preview/decision-workspace-preview";
import {
  CHANGELOG_RELEASES,
  CHANGELOG_LAST_UPDATED,
  formatReleaseDate,
  usedAreas,
  usedCategories,
  type ChangelogCategory,
  type ChangelogEntry,
  type PreviewKind,
  type ProductArea,
} from "@/config/changelog";

/**
 * The releases as a dated timeline: a rule runs down the left with a dot per
 * release, and the rule draws as the releases arrive on first view.
 */
function ReleaseTimeline({ children }: { children: React.ReactNode }) {
  const { ref, state } = useRevealOnView<HTMLDivElement>({ threshold: 0.05, settleMs: 2000 });
  return (
    <div ref={ref} data-run-reveal={state} className="relative flex flex-col gap-14">
      <span
        aria-hidden
        className="timeline-rule absolute bottom-2 left-[5px] top-3 w-px bg-[color:var(--brand-navy)]/15"
      />
      {children}
    </div>
  );
}

export const Route = createFileRoute("/changelog")({
  head: () =>
    noindexMarketingHead(undefined, "/changelog", {
      title: "Changelog | What shipped in TaaSFlow",
      description:
        "Verified releases for the TaaSFlow platform: what changed, what it affects, which product area it touches and who has access.",
    }),
  component: ChangelogPage,
});

/* ------------------------------------------------------------------ tokens */

const CATEGORY_TONE: Record<ChangelogCategory, string> = {
  New: "border-success/25 bg-success/[0.08] text-success",
  Improved:
    "border-[color:var(--brand-navy)]/20 bg-[color:var(--brand-navy)]/[0.06] text-[color:var(--brand-navy)]",
  Fixed: "border-info/25 bg-info/[0.07] text-info",
  Security: "border-warning/35 bg-warning/[0.12] text-warning-foreground",
  Integration:
    "border-[color:var(--brand-ocean-text)]/25 bg-[color:var(--brand-ocean-text)]/[0.07] text-[color:var(--brand-ocean-text)]",
  Developer: "border-border bg-muted text-muted-foreground",
};

const PREVIEWS: Record<PreviewKind, React.ComponentType<{ className?: string }>> = {
  "agent-runs": AgentRunsPreview,
  intelligence: IntelligencePreview,
  lifecycle: LifecyclePreview,
  "decision-workspace": DecisionWorkspacePreview,
};

/* --------------------------------------------------------------- filtering */

type Filter<T> = T | "all";

function FilterRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly T[];
  value: Filter<T>;
  onChange: (v: Filter<T>) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-full text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--brand-navy)]/70 sm:w-auto">
        {label}
      </span>
      {(["all", ...options] as Filter<T>[]).map((option) => {
        const active = option === value;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option)}
            className={`inline-flex min-h-9 items-center rounded-full border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-focus-ring)] ${
              active
                ? "border-[color:var(--brand-navy)] bg-[color:var(--blue-600)] text-[color:var(--brand-paper)]"
                : "border-[color:var(--brand-navy)]/15 text-[color:var(--brand-navy)]/80 hover:border-[color:var(--brand-navy)]/35"
            }`}
          >
            {option === "all" ? "All" : option}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ entries */

function EntryCard({ entry }: { entry: ChangelogEntry }) {
  const Preview = entry.preview ? PREVIEWS[entry.preview] : null;

  return (
    <article className="rounded-xl border border-[color:var(--brand-navy)]/10 bg-[color:var(--brand-paper)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${CATEGORY_TONE[entry.category]}`}
        >
          {entry.category}
        </span>
        <span className="text-xs text-[color:var(--brand-navy)]/70">{entry.area}</span>
      </div>

      <h3 className="mt-3 text-base font-semibold text-[color:var(--brand-navy)]">
        {entry.summary}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-[color:var(--brand-navy)]/80">
        {entry.impact}
      </p>

      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--brand-navy)]/70">
            Availability
          </dt>
          <dd className="mt-1 text-[color:var(--brand-navy)]/80">{entry.availability}</dd>
        </div>
        {entry.docHref ? (
          <div>
            <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--brand-navy)]/70">
              Documentation
            </dt>
            <dd className="mt-1">
              <Link
                to={entry.docHref}
                className="inline-flex min-h-9 items-center gap-1.5 font-medium text-[color:var(--brand-navy)] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-focus-ring)]"
              >
                {entry.docLabel ?? "Read more"}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </dd>
          </div>
        ) : null}
      </dl>

      {Preview ? (
        <div className="mt-5">
          <Preview />
        </div>
      ) : null}
    </article>
  );
}

/* --------------------------------------------------------------------- page */

function ChangelogPage() {
  const categories = React.useMemo(usedCategories, []);
  const areas = React.useMemo(usedAreas, []);
  const [category, setCategory] = React.useState<Filter<ChangelogCategory>>("all");
  const [area, setArea] = React.useState<Filter<ProductArea>>("all");

  const releases = React.useMemo(
    () =>
      CHANGELOG_RELEASES.map((release) => ({
        ...release,
        entries: release.entries.filter(
          (e) =>
            (category === "all" || e.category === category) && (area === "all" || e.area === area),
        ),
      })).filter((release) => release.entries.length > 0),
    [category, area],
  );

  const visibleCount = releases.reduce((n, r) => n + r.entries.length, 0);

  return (
    <SiteShell>
      <PublicSection className="pb-4">
        <PublicPage>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[color:var(--brand-navy)]/70">
            Changelog
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-[color:var(--brand-navy)] sm:text-4xl">
            What shipped in the TaaSFlow platform
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[color:var(--brand-navy)]/80">
            Every entry below is live in the product. We publish verified changes only — no roadmap
            items and no reconstructed history.
          </p>
          <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[color:var(--brand-navy)]/70">
            <span className="inline-flex items-center gap-1.5">
              <Rss className="h-4 w-4" aria-hidden />
              Last updated {formatReleaseDate(CHANGELOG_LAST_UPDATED)}
            </span>
            <Link
              to="/status"
              className="inline-flex min-h-9 items-center gap-1.5 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-focus-ring)]"
            >
              Current system status
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </p>
        </PublicPage>
      </PublicSection>

      <PublicSection className="py-0">
        <PublicPage>
          <div className="flex flex-col gap-3 rounded-xl border border-[color:var(--brand-navy)]/10 bg-[color:var(--brand-navy)]/[0.02] p-4 sm:p-5">
            <FilterRow
              label="Category"
              options={categories}
              value={category}
              onChange={setCategory}
            />
            <FilterRow label="Product area" options={areas} value={area} onChange={setArea} />
          </div>
          <p className="mt-3 text-sm text-[color:var(--brand-navy)]/70" aria-live="polite">
            Showing {visibleCount} {visibleCount === 1 ? "change" : "changes"}
          </p>
        </PublicPage>
      </PublicSection>

      <PublicSection>
        <PublicPage>
          {releases.length === 0 ? (
            <p className="rounded-xl border border-[color:var(--brand-navy)]/10 p-6 text-sm text-[color:var(--brand-navy)]/70">
              No changes match that combination. Clear a filter to see the full release.
            </p>
          ) : (
            <ReleaseTimeline>
              {releases.map((release, releaseIndex) => (
                <section
                  key={release.version}
                  aria-labelledby={`release-${release.version}`}
                  style={{ ["--line-i" as string]: releaseIndex }}
                  className="reveal-item relative pl-8 sm:pl-10"
                >
                  {/* A dot on the timeline for each dated release. */}
                  <span
                    aria-hidden
                    className="absolute left-0 top-2 size-[11px] rounded-full border-2 border-[color:var(--blue-600)] bg-[color:var(--brand-paper)]"
                  />
                  <div className="border-b border-[color:var(--brand-navy)]/10 pb-5">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h2
                        id={`release-${release.version}`}
                        className="text-xl font-semibold tracking-tight text-[color:var(--brand-navy)] sm:text-2xl"
                      >
                        {release.title}
                      </h2>
                      <span className="rounded-full border border-[color:var(--brand-navy)]/15 px-2.5 py-0.5 text-xs font-semibold text-[color:var(--brand-navy)]/70">
                        {release.version}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-[color:var(--brand-navy)]/70">
                      <time dateTime={release.date}>{formatReleaseDate(release.date)}</time>
                    </p>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[color:var(--brand-navy)]/80">
                      {release.summary}
                    </p>
                  </div>

                  <div className="mt-6 grid gap-4 lg:grid-cols-2">
                    {release.entries.map((entry) => (
                      <EntryCard key={entry.id} entry={entry} />
                    ))}
                  </div>
                </section>
              ))}
            </ReleaseTimeline>
          )}
        </PublicPage>
      </PublicSection>
    </SiteShell>
  );
}
