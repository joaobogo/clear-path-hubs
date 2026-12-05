/**
 * Shared template for the buyer-intent pages (flat-fee recruiting,
 * subscription recruiting, recruitment agency alternative, AI recruiting
 * agency, recruiting as a service).
 *
 * Server-rendered: the direct answer, every H2, the comparison table and the
 * FAQ are plain markup. The FAQPage JSON-LD is built from the same array that
 * renders the visible FAQ, so the two cannot drift.
 */
import { Link } from "@tanstack/react-router";
import { useRevealOnView } from "@/lib/motion/use-motion";
import {
  Breadcrumbs,
  CtaSection,
  PublicPage,
  PublicSection,
  SiteShell,
} from "@/components/marketing/site-shell";
import { faqScript, marketingHead, serviceScript } from "@/lib/marketing/head";
import { CTA_MESSAGE, CTA_HOW_IT_WORKS, CTA_PRIMARY } from "@/config/cta";
import { FIRST_SHORTLIST_TIMING, TIMING_FINE_PRINT } from "@/config/offer-facts";
import { EditorialCover } from "@/components/marketing/editorial-cover";
import { BUYER_PAGE_PHOTOGRAPHS } from "@/content/buyer-page-photographs";
import {
  DIMENSION_LABELS,
  MODEL_CELLS,
  MODEL_LABELS,
  MODEL_ORDER,
  MONEY_PAGES_LAST_UPDATED,
  type MoneyPageContent,
  type MoneySection,
} from "@/content/money-pages";

/** Route `head` for a money page: unique title, description and canonical, plus JSON-LD. */
export function moneyPageHead(page: MoneyPageContent) {
  return marketingHead(
    undefined,
    page.path,
    { title: page.title, description: page.description },
    {
      breadcrumbs: [
        { name: "Home", path: "/" },
        { name: page.breadcrumbLabel, path: page.path },
      ],
      scripts: [
        serviceScript({
          name: page.serviceName,
          description: page.description,
          path: page.path,
          serviceType: page.serviceType,
        }),
        faqScript(page.faqs),
      ],
    },
  );
}

/** Stable anchor for a section heading, used by the sticky contents. */
function sectionId(h2: string): string {
  return (
    "s-" +
    h2
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
  );
}

function Section({ section }: { section: MoneySection }) {
  return (
    <section className="mt-12 first:mt-0">
      <h2
        id={sectionId(section.h2)}
        className="scroll-mt-28 font-[family-name:var(--brand-font-display)] text-2xl font-semibold tracking-tight text-[color:var(--brand-navy)] sm:text-3xl"
      >
        {section.h2}
      </h2>
      {section.paragraphs.map((p) => (
        <p key={p} className="mt-4 text-base leading-relaxed text-[color:var(--brand-navy)]/85">
          {p}
        </p>
      ))}
      {section.bullets?.length ? (
        <ul className="mt-4 list-disc space-y-2 pl-5 text-base leading-relaxed text-[color:var(--brand-navy)]/85">
          {section.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function ComparisonTable({ page }: { page: MoneyPageContent }) {
  const { comparison } = page;
  // Rows arrive one by one the first time the table scrolls into view.
  const { ref, state } = useRevealOnView<HTMLDivElement>({ threshold: 0.25, settleMs: 1600 });
  return (
    <section className="mt-12" aria-labelledby={`${page.slug}-comparison`}>
      <h2
        id={`${page.slug}-comparison`}
        className="scroll-mt-28 font-[family-name:var(--brand-font-display)] text-2xl font-semibold tracking-tight text-[color:var(--brand-navy)] sm:text-3xl"
      >
        {comparison.h2}
      </h2>
      <p className="mt-4 text-base leading-relaxed text-[color:var(--brand-navy)]/85">
        {comparison.intro}
      </p>
      <div
        ref={ref}
        data-run-reveal={state}
        className="mt-6 overflow-x-auto rounded-xl border border-[color:var(--brand-navy)]/10"
      >
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <caption className="sr-only">Operating models compared in general terms</caption>
          <thead className="bg-[color:var(--brand-mist)]/50">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold text-[color:var(--brand-navy)]">
                Operating model
              </th>
              {comparison.dimensions.map((d) => (
                <th
                  key={d}
                  scope="col"
                  className="px-4 py-3 font-semibold text-[color:var(--brand-navy)]"
                >
                  {DIMENSION_LABELS[d]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MODEL_ORDER.map((m, rowIndex) => (
              <tr
                key={m}
                style={{ ["--line-i" as string]: rowIndex }}
                className={
                  m === "taasflow"
                    ? "reveal-item border-t border-[color:var(--brand-navy)]/10 bg-[color:var(--blue-50)] shadow-[inset_3px_0_0_var(--blue-600)]"
                    : "reveal-item border-t border-[color:var(--brand-navy)]/10"
                }
              >
                <th
                  scope="row"
                  className="px-4 py-3 align-top font-semibold text-[color:var(--brand-navy)]"
                >
                  {MODEL_LABELS[m]}
                </th>
                {comparison.dimensions.map((d) => (
                  <td key={d} className="px-4 py-3 align-top text-[color:var(--brand-navy)]/85">
                    {MODEL_CELLS[m][d]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {comparison.note ? (
        <p className="mt-3 text-sm text-[color:var(--brand-navy)]/70">{comparison.note}</p>
      ) : null}
    </section>
  );
}

/**
 * Sticky "On this page" list beside the reading column on wide screens.
 * Plain links to the section anchors, so it works without script.
 */
function PageContents({ page }: { page: MoneyPageContent }) {
  const items = [
    ...page.sections.map((s) => ({ id: sectionId(s.h2), label: s.h2 })),
    { id: `${page.slug}-comparison`, label: page.comparison.h2 },
    ...page.sectionsAfter.map((s) => ({ id: sectionId(s.h2), label: s.h2 })),
    { id: `${page.slug}-faq`, label: "Frequently asked questions" },
  ];
  return (
    <nav aria-label="On this page" className="hidden lg:block">
      <div className="sticky top-28">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[color:var(--brand-navy)]/70">
          On this page
        </p>
        <ol className="mt-3 space-y-2 border-l border-[color:var(--brand-navy)]/10">
          {items.map((it) => (
            <li key={it.id}>
              <a
                href={`#${it.id}`}
                className="-ml-px block border-l border-transparent pl-3 text-sm leading-snug text-[color:var(--brand-navy)]/75 hover:border-[color:var(--blue-600)] hover:text-[color:var(--brand-navy)]"
              >
                {it.label}
              </a>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}

export function MoneyPageView({ page }: { page: MoneyPageContent }) {
  const photograph =
    BUYER_PAGE_PHOTOGRAPHS[page.slug] ?? BUYER_PAGE_PHOTOGRAPHS["recruiting-as-a-service"];
  if (!photograph) return null;
  return (
    <SiteShell hideClosingBand>
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: page.breadcrumbLabel }]} />

      <EditorialCover
        image={photograph.src}
        alt={photograph.alt}
        width={photograph.width}
        height={photograph.height}
      >
        <div className="max-w-3xl">
          <p className="editorial-cover-muted text-[11px] font-semibold uppercase tracking-[0.22em]">
            {page.eyebrow}
          </p>
          <h1 className="editorial-cover-copy mt-4 font-[family-name:var(--brand-font-display)] text-4xl font-semibold leading-[1.1] text-balance sm:text-5xl">
            {page.h1}
          </h1>
          <p className="editorial-cover-muted mt-6 text-lg leading-relaxed">{page.directAnswer}</p>
          <p className="editorial-cover-muted mt-3 text-sm">
            Last updated: {MONEY_PAGES_LAST_UPDATED}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to={CTA_PRIMARY.to}
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-[color:var(--blue-600)] px-5 py-2.5 text-sm font-semibold text-[color:var(--brand-on-dark)] shadow-sm hover:opacity-90"
            >
              {CTA_PRIMARY.label}
            </Link>
            <Link
              to={CTA_MESSAGE.to}
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-[color:var(--brand-on-dark)]/40 px-5 py-2.5 text-sm font-semibold text-[color:var(--brand-on-dark)] hover:bg-[color:var(--brand-on-dark)]/10"
            >
              {CTA_MESSAGE.label}
            </Link>
          </div>
        </div>
      </EditorialCover>

      <PublicSection className="pt-6">
        <PublicPage>
          <div className="lg:grid lg:grid-cols-[minmax(0,680px)_minmax(0,220px)] lg:justify-between lg:gap-12">
            <article className="min-w-0 max-w-[680px]">
              {page.sections.map((s) => (
                <Section key={s.h2} section={s} />
              ))}
              <ComparisonTable page={page} />
              {page.sectionsAfter.map((s) => (
                <Section key={s.h2} section={s} />
              ))}

              <section className="mt-12" aria-labelledby={`${page.slug}-faq`}>
                <h2
                  id={`${page.slug}-faq`}
                  className="scroll-mt-28 font-[family-name:var(--brand-font-display)] text-2xl font-semibold tracking-tight text-[color:var(--brand-navy)] sm:text-3xl"
                >
                  Frequently asked questions
                </h2>
                <div className="mt-6 space-y-3">
                  {page.faqs.map((f) => (
                    <details
                      key={f.q}
                      className="group rounded-xl border border-[color:var(--brand-navy)]/10 bg-white p-5"
                    >
                      <summary className="cursor-pointer list-none text-base font-semibold text-[color:var(--brand-navy)]">
                        {f.q}
                      </summary>
                      <p className="mt-3 text-sm leading-relaxed text-[color:var(--brand-navy)]/85">
                        {f.a}
                      </p>
                    </details>
                  ))}
                </div>
              </section>

              <nav className="mt-12" aria-label="Related pages">
                <h2 className="font-[family-name:var(--brand-font-display)] text-2xl font-semibold tracking-tight text-[color:var(--brand-navy)]">
                  Keep reading
                </h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {page.related.map((r) => (
                    <li key={r.to}>
                      <Link
                        to={r.to}
                        className="block rounded-xl border border-[color:var(--brand-navy)]/10 bg-white p-4 hover:border-[color:var(--brand-ocean)]/40"
                      >
                        <span className="block text-sm font-semibold text-[color:var(--brand-navy)]">
                          {r.label}
                        </span>
                        <span className="mt-0.5 block text-sm text-[color:var(--brand-navy)]/75">
                          {r.desc}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </article>
            <PageContents page={page} />
          </div>
        </PublicPage>
      </PublicSection>

      <CtaSection
        eyebrow={page.eyebrow}
        title="Try it on one role."
        description={`${FIRST_SHORTLIST_TIMING} ${TIMING_FINE_PRINT}`}
        primary={{ to: CTA_PRIMARY.to, label: CTA_PRIMARY.label }}
        secondary={{ to: CTA_MESSAGE.to, label: CTA_MESSAGE.label }}
        tertiary={{ to: CTA_HOW_IT_WORKS.to, label: CTA_HOW_IT_WORKS.label }}
      />
    </SiteShell>
  );
}
