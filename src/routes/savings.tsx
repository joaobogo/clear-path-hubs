import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { makeRouteErrorComponent } from "@/components/workspace/route-states";
import { marketingHead } from "@/lib/marketing/head";
import { SiteShell, PublicPage, PublicSection, CtaSection } from "@/components/marketing/site-shell";
import { PageConnections } from "@/components/marketing/page-connections";
import {
  AgencyComparator,
  DEFAULTS,
  type ComparatorValues,
} from "@/components/marketing/agency-comparator";
import { ShareBar } from "@/components/marketing/savings/share-bar";
import { BeyondInvoice } from "@/components/marketing/savings/beyond-invoice";
import { SavingsReceipts } from "@/components/marketing/savings/savings-receipts";
import { RunFlow } from "@/components/marketing/run-flow/RunFlow";
import { WhoSwitcher } from "@/components/marketing/savings/who-switcher";
import { brand } from "@/config/brand";
import { CTA_HOW_IT_WORKS, CTA_MESSAGE, CTA_PRIMARY } from "@/config/cta";
import { AGENCIES_PAGE } from "@/content/compare-pages";
import {
  hasSavingsParams,
  initialValuesFrom,
  parseSavingsSearch,
  preparedForLine,
  toSavingsSearch,
  type SavingsSearch,
  type SavingsWho,
} from "@/lib/savings/params";
import { useSectionReveal } from "@/lib/savings/use-section-reveal";

/**
 * /savings — the cost calculator as a page a buyer can be sent.
 *
 * Every figure comes from the calculator maths (`compareCosts`) and the
 * published packages; the page adds no number of its own. A link can carry
 * the four calculator values and a "prepared for" name: such links are
 * noindex, analytics sees the bare path only (REDACT_QUERY_PATHS), and the
 * labels are plain text, sanitised in `parseSavingsSearch`.
 */
export const Route = createFileRoute("/savings")({
  validateSearch: (search: Record<string, unknown>): SavingsSearch => parseSavingsSearch(search),
  loaderDeps: ({ search }) => ({
    hasParams: hasSavingsParams(search),
    forLabel: search.for,
    nameLabel: search.name,
  }),
  loader: ({ deps }) => deps,
  head: ({ loaderData }) =>
    marketingHead(
      undefined,
      "/savings",
      {
        title: "Recruiting Cost Calculator: Agency Fees vs TaaSFlow",
        description:
          "Set your hires, salary and agency fee, and compare agency fees with a published TaaSFlow package over 12 months. Share the numbers or save them as a PDF.",
      },
      {
        robots: loaderData?.hasParams ? "noindex, follow" : undefined,
        image: "/og-savings.png",
        breadcrumbs: [
          { name: "Home", path: "/" },
          { name: "Savings calculator", path: "/savings" },
        ],
      },
    ),
  errorComponent: makeRouteErrorComponent("public", "savings"),
  component: SavingsPage,
});

const URL_DEBOUNCE_MS = 300;

function fullValues(search: SavingsSearch): ComparatorValues {
  return {
    positions: DEFAULTS.positions,
    hires: DEFAULTS.hires,
    salary: DEFAULTS.salary,
    agencyPct: DEFAULTS.agencyPct,
    ...initialValuesFrom(search),
  };
}

/** "4 December 2026", in the reader's own calendar. */
function todayLabel(): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date());
}

function SavingsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/savings" });
  const [values, setValues] = useState<ComparatorValues>(() => fullValues(search));
  const [labels, setLabels] = useState<Pick<SavingsSearch, "for" | "name">>(() => ({
    for: search.for,
    name: search.name,
  }));
  const [who, setWho] = useState<SavingsWho>(() => search.who ?? "finance");
  const prepared = preparedForLine(labels);
  const pageRef = useRef<HTMLDivElement | null>(null);
  useSectionReveal(pageRef);

  // The URL stays bare until the first change, then carries all four values.
  const timer = useRef<number | undefined>(undefined);
  const writeUrl = useCallback(
    (patch: Partial<SavingsSearch>) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        void navigate({
          search: (prev) => {
            const next: SavingsSearch = { ...prev, ...patch };
            for (const k of Object.keys(next) as (keyof SavingsSearch)[]) {
              if (next[k] === undefined) delete next[k];
            }
            return next;
          },
          replace: true,
          resetScroll: false,
        });
      }, URL_DEBOUNCE_MS);
    },
    [navigate],
  );
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onValuesChange = useCallback(
    (v: ComparatorValues) => {
      setValues(v);
      writeUrl(toSavingsSearch(v));
    },
    [writeUrl],
  );
  const onLabelsChange = useCallback(
    (next: Pick<SavingsSearch, "for" | "name">) => {
      setLabels(next);
      writeUrl({ ...toSavingsSearch(values), for: next.for, name: next.name });
    },
    [values, writeUrl],
  );

  const onWhoChange = useCallback(
    (next: SavingsWho) => {
      setWho(next);
      writeUrl({ who: next });
    },
    [writeUrl],
  );

  const agencySection = AGENCIES_PAGE.sections.find((s) => s.bullets && /better choice/i.test(s.h2));

  return (
    <SiteShell hideClosingBand>
      <div className="savings-page" ref={pageRef}>
        {/* Print only: whose numbers these are, and when they were printed. */}
        <div className="savings-print-header hidden" aria-hidden>
          <img src={brand.logos.primary} alt="" width={116} height={28} />
          <p className="num" suppressHydrationWarning>
            {todayLabel()}
          </p>
          {prepared ? (
            <p className="savings-print-for" data-clarity-mask="true" data-hj-suppress="">
              {prepared}
            </p>
          ) : null}
        </div>

        <PublicSection className="pb-0 pt-8 sm:pb-0 sm:pt-12 lg:pb-0 lg:pt-14">
          <PublicPage>
            {prepared ? (
              <p
                className="savings-screen-only mb-4 inline-flex max-w-full items-center rounded-full border border-[color:var(--rule-2)] px-3 py-1 text-sm font-medium text-[color:var(--ink)]"
                data-clarity-mask="true"
                data-hj-suppress=""
              >
                <span className="truncate">{prepared}</span>
              </p>
            ) : null}
            <p className="narrow text-[13px] font-medium text-[color:var(--faint)]">Savings</p>
            <h1 className="display mt-2 text-[40px] text-[color:var(--ink)] sm:text-[52px] lg:text-[60px]">
              See what you keep.
            </h1>
            <p className="savings-screen-only mt-4 max-w-[640px] text-lg leading-[1.45] text-[color:var(--slate)] sm:text-[19px]">
              Move the sliders to your hiring plan. The comparison uses our published prices and the
              agency fee you set.
            </p>
          </PublicPage>
        </PublicSection>

        <PublicSection id="calculator" className="scroll-mt-24 pt-6 sm:pt-8 lg:pt-8">
          <PublicPage>
            <div data-clarity-mask="true" data-hj-suppress="">
              <AgencyComparator
                initial={values}
                onValuesChange={onValuesChange}
                headingLevel={2}
                privacyNote="Nothing you set is saved or sent. Copy link puts these four values in the link you share."
              />
            </div>
            <div className="mt-8">
              <ShareBar values={values} labels={labels} onLabelsChange={onLabelsChange} />
            </div>
          </PublicPage>
        </PublicSection>

        <SavingsReceipts values={values} />

        <BeyondInvoice />

        <WhoSwitcher value={who} onChange={onWhoChange} values={values} />

        <PublicSection id="how-the-work-runs" className="scroll-mt-24">
          <PublicPage>
            <div className="border-t border-[color:var(--rule)] pt-12">
              <h2 className="max-w-[20ch] text-[32px] leading-[1.08] text-[color:var(--ink)] sm:text-[40px] sm:leading-[1.04]">
                What the package pays for.
              </h2>
              <p className="mt-4 max-w-[640px] text-[17px] leading-relaxed text-[color:var(--slate)]">
                One role from your brief to your decision, and who does the work at each stage.
              </p>
              <div className="mt-8">
                <RunFlow variant="compact" mode="autoplay" idPrefix="savings-runflow" />
              </div>
              <Link
                to={CTA_HOW_IT_WORKS.to}
                className="savings-screen-only mt-6 inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-[color:var(--blue-600)] underline underline-offset-4"
              >
                {CTA_HOW_IT_WORKS.label}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </PublicPage>
        </PublicSection>

        {agencySection ? (
          <PublicSection id="agency-better" className="savings-screen-only">
            <PublicPage>
              <div className="grid gap-8 border-t border-[color:var(--rule)] pt-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
                <div>
                  <h2 className="max-w-[16ch] text-[32px] leading-[1.08] text-[color:var(--ink)] sm:text-[40px] sm:leading-[1.04]">
                    When an agency is the better choice.
                  </h2>
                  <Link
                    to="/compare/recruiting-agencies"
                    className="mt-6 inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-[color:var(--blue-600)] underline underline-offset-4"
                  >
                    TaaSFlow vs recruiting agencies
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </div>
                <div>
                  {agencySection.paragraphs.map((p) => (
                    <p key={p} className="text-[17px] leading-relaxed text-[color:var(--slate)]">
                      {p}
                    </p>
                  ))}
                  <ul className="mt-5 flex flex-col gap-3">
                    {agencySection.bullets?.map((b) => (
                      <li key={b} className="border-l-2 border-[color:var(--blue-600)] pl-4 text-[17px] text-[color:var(--ink)]">
                        {b}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </PublicPage>
          </PublicSection>
        ) : null}

        <div className="savings-screen-only">
          <CtaSection
            eyebrow="Ready when you are"
            title="Share your first role."
            description="Request the pilot for one role, or send us a message to talk it through first."
            primary={CTA_PRIMARY}
            secondary={CTA_MESSAGE}
          />
          <PageConnections
            commercial={{ to: "/pricing", label: "Pricing", desc: "The pilot and every package total." }}
            explainer={{ to: "/how-it-works", label: "How it works", desc: "From your brief to a ranked shortlist." }}
            resource={{ to: "/sample-shortlist", label: "A sample shortlist", desc: "What a signed shortlist looks like." }}
            audience={{ to: AGENCIES_PAGE.path, label: "TaaSFlow vs recruiting agencies", desc: "Contingency compared in general terms." }}
          />
        </div>
      </div>
    </SiteShell>
  );
}
