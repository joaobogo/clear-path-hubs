import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, Check, Minus } from "lucide-react";
import type { ReactNode } from "react";
import {
  Breadcrumbs,
  CtaSection,
  PublicPage,
  PublicSection,
  SiteShell,
} from "@/components/marketing/site-shell";
import { TaasWorkflow } from "@/components/marketing/taas/taas-workflow";
import { RunLinkButton } from "@/components/system/run-button";
import { faqScript } from "@/lib/marketing/head";
import { noindexMarketingHead } from "@/lib/marketing/noindex-head";
import { CANONICAL_ORIGIN } from "@/lib/canonical-origin";
import { useRevealOnView } from "@/lib/motion/use-motion";
import { BLOG_AUTHORS, JOHN_KASPRZAK_ID } from "@/content/blog-authors";
import { PRICE_PILOT_DISPLAY } from "@/config/pricing-core";
import {
  COMPARISON,
  COST,
  FIT,
  HOW_IT_WORKS,
  HOW_TAASFLOW,
  MARKET,
  SOURCES,
  TAAS_DESCRIPTION,
  TAAS_DIRECT_ANSWER,
  TAAS_FAQ,
  TAAS_H1,
  TAAS_PATH,
  TAAS_PUBLISHED,
  TAAS_RELATED,
  TAAS_REVIEWED,
  TAAS_TITLE,
  source,
} from "@/content/talent-as-a-service";

// Pillar page for "talent as a service" (SEO brief B1). Held at noindex until
// John has reviewed it; on approval, move TAAS_PATH from NOINDEX_STATIC_PATHS
// (indexability.ts) to STATIC_PATHS (index-config.ts).

const AUTHOR = BLOG_AUTHORS[JOHN_KASPRZAK_ID]!;

export const Route = createFileRoute("/talent-as-a-service")({
  head: () =>
    noindexMarketingHead(
      undefined,
      TAAS_PATH,
      { title: TAAS_TITLE, description: TAAS_DESCRIPTION },
      {
        breadcrumbs: [{ name: "Talent as a Service", path: TAAS_PATH }],
        scripts: [
          {
            type: "application/ld+json",
            children: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebPage",
              "@id": `${CANONICAL_ORIGIN}${TAAS_PATH}`,
              url: `${CANONICAL_ORIGIN}${TAAS_PATH}`,
              name: TAAS_H1,
              description: TAAS_DESCRIPTION,
              datePublished: TAAS_PUBLISHED,
              dateModified: TAAS_REVIEWED,
              inLanguage: "en",
              about: { "@type": "Thing", name: "Talent as a Service" },
              author: {
                "@type": "Person",
                "@id": `${CANONICAL_ORIGIN}${AUTHOR.url}#person`,
                name: AUTHOR.name,
                url: `${CANONICAL_ORIGIN}${AUTHOR.url}`,
              },
              publisher: { "@id": `${CANONICAL_ORIGIN}/#organization` },
              citation: SOURCES.map((s) => s.url),
            }),
          },
          faqScript([...TAAS_FAQ]),
        ],
      },
    ),
  component: TalentAsAServicePage,
});

function formatDate(iso: string) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

const H2 =
  "scroll-mt-28 font-[family-name:var(--brand-font-display)] text-[28px] font-semibold leading-tight tracking-tight text-[color:var(--ink)] sm:text-[34px]";
const ANSWER = "mt-4 text-lg leading-relaxed text-[color:var(--ink)]";
const BODY = "mt-4 text-base leading-relaxed text-[color:var(--slate)]";

function Section({
  id,
  h2,
  answer,
  children,
  wide = false,
}: {
  id: string;
  h2: string;
  answer: string;
  children?: ReactNode;
  wide?: boolean;
}) {
  return (
    <PublicSection id={id} className="border-t border-[color:var(--rule)]">
      <PublicPage>
        <div className="max-w-[760px]">
          <h2 className={H2}>{h2}</h2>
          <p className={ANSWER}>{answer}</p>
        </div>
        {wide ? children : <div className="max-w-[760px]">{children}</div>}
      </PublicPage>
    </PublicSection>
  );
}

function SourceLink({ id }: { id: string }) {
  const s = source(id);
  return (
    <a
      href={s.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-0.5 whitespace-nowrap text-sm font-medium text-[color:var(--blue-600)] underline-offset-4 hover:underline"
    >
      {s.publisher}
      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
    </a>
  );
}

function ModelTable() {
  const { ref, state } = useRevealOnView<HTMLDivElement>({ threshold: 0.2, settleMs: 1400 });
  return (
    <div
      ref={ref}
      data-run-reveal={state}
      className="mt-8 overflow-x-auto rounded-xl border border-[color:var(--rule)]"
    >
      <table className="w-full min-w-[760px] border-collapse text-left text-sm">
        <caption className="sr-only">
          Hiring models compared on cost, speed, control and ownership
        </caption>
        <thead className="bg-[color:var(--brand-mist)]/50">
          <tr>
            {COMPARISON.columns.map((c) => (
              <th key={c} scope="col" className="px-4 py-3 font-semibold text-[color:var(--ink)]">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {COMPARISON.rows.map((r, i) => (
            <tr
              key={r.model}
              className={
                r.highlight
                  ? "reveal-item border-t border-[color:var(--rule)] bg-[color:var(--blue-50)] shadow-[inset_3px_0_0_var(--blue-600)]"
                  : "reveal-item border-t border-[color:var(--rule)]"
              }
              style={{ ["--line-i" as string]: i }}
            >
              <th
                scope="row"
                className="px-4 py-3.5 align-top font-semibold text-[color:var(--ink)]"
              >
                {r.model}
              </th>
              <td className="px-4 py-3.5 align-top text-[color:var(--slate)]">{r.cost}</td>
              <td className="px-4 py-3.5 align-top text-[color:var(--slate)]">{r.speed}</td>
              <td className="px-4 py-3.5 align-top text-[color:var(--slate)]">{r.control}</td>
              <td className="px-4 py-3.5 align-top text-[color:var(--slate)]">{r.ownership}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CostChart() {
  const { ref, state } = useRevealOnView<HTMLElement>({ threshold: 0.3, settleMs: 1600 });
  const max = Math.max(...COST.chart.map((b) => b.value));
  return (
    <figure
      ref={ref}
      data-run-reveal={state}
      className="mt-8 rounded-xl border border-[color:var(--rule)] p-5 sm:p-6"
    >
      <figcaption className="text-sm font-semibold text-[color:var(--ink)]">
        {COST.chartTitle}
      </figcaption>
      <ul className="mt-5 space-y-4">
        {COST.chart.map((b, i) => (
          <li key={b.label}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
              <span className="font-medium text-[color:var(--ink)]">{b.label}</span>
              <span className="font-semibold tabular-nums text-[color:var(--ink)]">
                ${b.value.toLocaleString("en-US")}
              </span>
            </div>
            <div className="mt-1.5 h-2.5 rounded-full bg-[color:var(--brand-mist)]">
              <div
                className={
                  "highlight" in b && b.highlight
                    ? "taas-bar h-full rounded-full bg-[color:var(--blue-600)]"
                    : "taas-bar h-full rounded-full bg-[color:var(--slate)]/45"
                }
                style={{
                  width: `${Math.max(1.5, (b.value / max) * 100)}%`,
                  ["--line-i" as string]: i,
                }}
              />
            </div>
            <p className="mt-1 text-xs text-[color:var(--faint)]">
              {b.note}
              {"sourceId" in b && b.sourceId ? (
                <>
                  {" · "}
                  <a
                    href={source(b.sourceId).url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2 hover:text-[color:var(--blue-600)]"
                  >
                    source
                  </a>
                </>
              ) : null}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-xs text-[color:var(--faint)]">
        Agency figures are 20% and 25% of an $85,000 salary. The TaaSFlow figure is the published
        pilot price for one role.
      </p>
    </figure>
  );
}

function TalentAsAServicePage() {
  return (
    <SiteShell hideClosingBand>
      <Breadcrumbs items={[{ label: "Home", to: "/" }, { label: "Talent as a Service" }]} />

      {/* Answer first */}
      <PublicSection className="pt-8">
        <PublicPage>
          <div className="max-w-[860px]">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[color:var(--blue-600)]">
              Talent as a Service · Guide
            </p>
            <h1 className="mt-3 font-[family-name:var(--brand-font-display)] text-[38px] font-semibold leading-[1.05] tracking-tight text-[color:var(--ink)] sm:text-[52px]">
              {TAAS_H1}
            </h1>
            <p className="mt-6 max-w-[760px] text-xl leading-relaxed text-[color:var(--ink)]">
              {TAAS_DIRECT_ANSWER}
            </p>
            <p className="mt-5 text-sm text-[color:var(--slate)]">
              By{" "}
              <Link
                to={AUTHOR.url!}
                rel="author"
                className="font-medium text-[color:var(--ink)] underline-offset-4 hover:underline"
              >
                {AUTHOR.name}
              </Link>
              , {AUTHOR.role} · Published{" "}
              <time dateTime={TAAS_PUBLISHED}>{formatDate(TAAS_PUBLISHED)}</time> · Last reviewed{" "}
              <time dateTime={TAAS_REVIEWED}>{formatDate(TAAS_REVIEWED)}</time>
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <RunLinkButton to="/pilot">Start the {PRICE_PILOT_DISPLAY} pilot</RunLinkButton>
              <RunLinkButton to="/intake" variant="ghost">
                Share a role
              </RunLinkButton>
            </div>
          </div>
        </PublicPage>
      </PublicSection>

      <Section id="how-it-works" h2={HOW_IT_WORKS.h2} answer={HOW_IT_WORKS.answer} wide>
        <TaasWorkflow className="mt-10" />
        <div className="max-w-[760px]">
          {HOW_IT_WORKS.after.map((p, i) => (
            <p key={i} className={i === 0 ? BODY : "mt-3 text-sm text-[color:var(--faint)]"}>
              {p}
            </p>
          ))}
          <Link
            to="/how-it-works"
            className="mt-5 inline-flex min-h-11 items-center gap-1 font-medium text-[color:var(--blue-600)] underline-offset-4 hover:underline"
          >
            See each step in detail <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </Section>

      <Section id="compared" h2={COMPARISON.h2} answer={COMPARISON.answer} wide>
        <ModelTable />
        <p className="mt-3 max-w-[760px] text-sm text-[color:var(--faint)]">
          The other models are described in general terms; individual providers vary. For a closer
          look at agencies, see{" "}
          <Link
            to="/compare/recruiting-agencies"
            className="underline underline-offset-2 hover:text-[color:var(--blue-600)]"
          >
            TaaSFlow compared with recruiting agencies
          </Link>
          .
        </p>
      </Section>

      <Section id="cost" h2={COST.h2} answer={COST.answer}>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {COST.models.map((m) => (
            <div key={m.title} className="rounded-xl border border-[color:var(--rule)] p-4">
              <p className="font-semibold text-[color:var(--ink)]">{m.title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[color:var(--slate)]">{m.body}</p>
            </div>
          ))}
        </div>
        {COST.paragraphs.map((p) => (
          <p key={p} className={BODY}>
            {p}
          </p>
        ))}
        <CostChart />
        <div className="mt-6 flex flex-wrap gap-x-6">
          <Link
            to="/pricing"
            className="inline-flex min-h-11 items-center gap-1 font-medium text-[color:var(--blue-600)] underline-offset-4 hover:underline"
          >
            Every package total <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link
            to="/flat-fee-recruiting"
            className="inline-flex min-h-11 items-center gap-1 font-medium text-[color:var(--blue-600)] underline-offset-4 hover:underline"
          >
            How flat-fee recruiting works <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </Section>

      <Section id="fit" h2={FIT.h2} answer={FIT.answer} wide>
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-[color:var(--blue-600)]/25 bg-[color:var(--blue-50)]/60 p-5 sm:p-6">
            <h3 className="font-semibold text-[color:var(--ink)]">A good fit when</h3>
            <ul className="mt-4 space-y-3">
              {FIT.good.map((g) => (
                <li key={g} className="flex gap-2.5 text-[color:var(--ink)]">
                  <Check
                    className="mt-1 h-4 w-4 shrink-0 text-[color:var(--blue-600)]"
                    aria-hidden
                  />
                  <span>{g}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-[color:var(--rule)] p-5 sm:p-6">
            <h3 className="font-semibold text-[color:var(--ink)]">Not the right tool when</h3>
            <ul className="mt-4 space-y-3">
              {FIT.poor.map((g) => (
                <li key={g} className="flex gap-2.5 text-[color:var(--slate)]">
                  <Minus className="mt-1 h-4 w-4 shrink-0 text-[color:var(--faint)]" aria-hidden />
                  <span>{g}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section id="market" h2={MARKET.h2} answer={MARKET.answer} wide>
        <ol className="mt-8 grid gap-x-10 gap-y-2 md:grid-cols-2">
          {MARKET.trends.map((t, i) => (
            <li key={t.title} className="border-t border-[color:var(--rule)] py-5">
              <p className="text-xs font-semibold tabular-nums text-[color:var(--blue-600)]">
                {String(i + 1).padStart(2, "0")}
              </p>
              <h3 className="mt-1 text-lg font-semibold text-[color:var(--ink)]">{t.title}</h3>
              <p className="mt-1.5 leading-relaxed text-[color:var(--slate)]">{t.body}</p>
              <p className="mt-2">
                <SourceLink id={t.sourceId} />
              </p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="taasflow" h2={HOW_TAASFLOW.h2} answer={HOW_TAASFLOW.answer} wide>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {HOW_TAASFLOW.points.map((p) => (
            <div key={p.title} className="rounded-xl border border-[color:var(--rule)] p-5">
              <p className="font-semibold text-[color:var(--ink)]">{p.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-[color:var(--slate)]">{p.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 max-w-[760px] text-sm text-[color:var(--faint)]">
          Want to compare candidates the same way in your own interviews? Use the{" "}
          <Link
            to="/blog/$slug"
            params={{ slug: "interview-scorecard-template" }}
            className="underline underline-offset-2 hover:text-[color:var(--blue-600)]"
          >
            free interview scorecard builder
          </Link>
          .
        </p>
      </Section>

      <PublicSection id="faq" className="border-t border-[color:var(--rule)]">
        <PublicPage>
          <div className="max-w-[760px]">
            <h2 className={H2}>Frequently asked questions</h2>
            <div className="mt-6 divide-y divide-[color:var(--rule)] border-y border-[color:var(--rule)]">
              {TAAS_FAQ.map((f) => (
                <details key={f.q} className="group py-4">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-semibold text-[color:var(--ink)]">
                    {f.q}
                    <span
                      aria-hidden
                      className="text-xl leading-none text-[color:var(--blue-600)] transition-transform group-open:rotate-45 motion-reduce:transition-none"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-2 leading-relaxed text-[color:var(--slate)]">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </PublicPage>
      </PublicSection>

      <PublicSection className="border-t border-[color:var(--rule)]">
        <PublicPage>
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-[color:var(--faint)]">
            Keep reading
          </h2>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TAAS_RELATED.map((r) => (
              <li key={r.to}>
                <Link
                  to={r.to}
                  className="page-connection flex h-full flex-col rounded-xl border border-[color:var(--rule)] p-4"
                >
                  <span className="font-semibold text-[color:var(--ink)]">{r.label}</span>
                  <span className="mt-1 text-sm text-[color:var(--slate)]">{r.desc}</span>
                </Link>
              </li>
            ))}
          </ul>

          <h2 className="mt-12 text-sm font-semibold uppercase tracking-[0.12em] text-[color:var(--faint)]">
            Sources
          </h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-[color:var(--slate)]">
            {SOURCES.map((s) => (
              <li key={s.id}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-2 hover:text-[color:var(--blue-600)]"
                >
                  {s.label}
                </a>
                , {s.publisher}
              </li>
            ))}
          </ol>
        </PublicPage>
      </PublicSection>

      <CtaSection
        eyebrow="Try it on one role"
        title={`Run one role for ${PRICE_PILOT_DISPLAY} and judge the shortlist yourself.`}
        description="The pilot is a paid evaluation of one role, one time per company. You see the brief, the evidence and the ranked shortlist before you decide on more."
        primary={{ to: "/pilot", label: `Start the ${PRICE_PILOT_DISPLAY} pilot` }}
        secondary={{ to: "/intake", label: "Share a role" }}
      />
    </SiteShell>
  );
}
