import { useMemo, type ReactNode } from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { PublicPage, PublicSection } from "@/components/marketing/site-shell";
import { comparatorInput, type ComparatorValues } from "@/components/marketing/agency-comparator";
import { RUN_FLOW_STAGES, SIGNED_ROWS, SIGNED_WHAT } from "@/components/marketing/run-flow/run-flow-stages";
import { formatUsdExact } from "@/config/pricing-core";
import { HUMAN_OVERSIGHT_NOTE } from "@/config/offer-facts";
import { PROMISES } from "@/content/candidate-journey";
import { stakeholder } from "@/content/stakeholders";
import { compareCosts } from "@/lib/pricing-comparison";
import {
  PREVIEW_AGENT_RUNS,
  PREVIEW_RUN_SIGNED_AT,
  REPRESENTATIVE_LABEL,
  SAMPLE_SHORTLIST,
  SAMPLE_SHORTLIST_REQUIREMENTS,
} from "@/lib/previews/representative-fixtures";
import { SAVINGS_WHO, type SavingsWho } from "@/lib/savings/params";
import { cn } from "@/lib/utils";

/**
 * "What each person on the hire gets." Five tabs, one per person who has a
 * stake in the hire, each two or three lines of published copy and a small
 * scene. Finance's scene is the visitor's own calculator totals; the others
 * are the representative fixtures, labelled as example data.
 *
 * The tab is in the URL (who=), so a link can open on the reader's panel.
 * Without JavaScript, and in print, all five render as cards.
 */
type Panel = {
  key: SavingsWho;
  tab: string;
  title: string;
  lines: string[];
};

const FINANCE = stakeholder("finance");
const HIRING_MANAGER = stakeholder("hm");
const TALENT = stakeholder("ta");
const PROCUREMENT = stakeholder("procurement");
const [KNOW_WHERE] = PROMISES;
const AUDIT_LINE = TALENT.proof.find((p) => /time-stamped/i.test(p)) ?? TALENT.proof[0]!;

export const WHO_PANELS: readonly Panel[] = [
  { key: "finance", tab: "Finance", title: FINANCE.title, lines: [FINANCE.headline] },
  { key: "hiring-manager", tab: "Hiring manager", title: HIRING_MANAGER.title, lines: [HIRING_MANAGER.headline] },
  { key: "hr", tab: "HR and talent", title: TALENT.title, lines: [TALENT.headline] },
  {
    key: "candidates",
    tab: "Candidates",
    title: `${KNOW_WHERE!.title}.`,
    lines: [KNOW_WHERE!.body, HUMAN_OVERSIGHT_NOTE],
  },
  { key: "leadership", tab: "Leadership", title: AUDIT_LINE, lines: [PROCUREMENT.headline] },
];

// Panel order must match the URL vocabulary.
if (WHO_PANELS.map((p) => p.key).join() !== SAVINGS_WHO.join()) {
  throw new Error("who-switcher: panels and SAVINGS_WHO disagree");
}

export function WhoSwitcher({
  value,
  onChange,
  values,
}: {
  value: SavingsWho;
  onChange: (next: SavingsWho) => void;
  values: ComparatorValues;
}) {
  return (
    <PublicSection id="who-gets-what" className="savings-section scroll-mt-24">
      <PublicPage>
        <div className="border-t border-[color:var(--rule)] pt-12">
          <h2 className="max-w-[20ch] text-[32px] leading-[1.08] text-[color:var(--ink)] sm:text-[40px] sm:leading-[1.04]">
            What each person on the hire gets.
          </h2>

          <TabsPrimitive.Root
            value={value}
            onValueChange={(v) => onChange(v as SavingsWho)}
            className="who-tabs mt-8"
            activationMode="automatic"
          >
            <TabsPrimitive.List
              aria-label="Who are you?"
              className="flex flex-wrap gap-2"
              data-print-hide=""
            >
              {WHO_PANELS.map((p) => (
                <TabsPrimitive.Trigger
                  key={p.key}
                  value={p.key}
                  className={cn(
                    "inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-medium transition-colors duration-[var(--taas-motion-instant)]",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--blue-600)]",
                    "border-[color:var(--rule-2)] bg-[color:var(--white)] text-[color:var(--ink)] hover:border-[color:var(--blue-600)]",
                    "data-[state=active]:border-[color:var(--blue-600)] data-[state=active]:bg-[color:var(--blue-600)] data-[state=active]:text-[color:var(--white)]",
                  )}
                >
                  {p.tab}
                </TabsPrimitive.Trigger>
              ))}
            </TabsPrimitive.List>
            {WHO_PANELS.map((p) => (
              <TabsPrimitive.Content
                key={p.key}
                value={p.key}
                forceMount
                className="who-panel mt-6 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--blue-600)] data-[state=inactive]:hidden"
              >
                <PanelBody panel={p} values={values} />
              </TabsPrimitive.Content>
            ))}
          </TabsPrimitive.Root>

          {/* No JavaScript: the tabs cannot switch, so show every panel. */}
          <noscript>
            <style>{".who-tabs{display:none}"}</style>
            <div className="mt-8 flex flex-col gap-6">
              {WHO_PANELS.map((p) => (
                <PanelBody key={p.key} panel={p} values={values} showTab />
              ))}
            </div>
          </noscript>
        </div>
      </PublicPage>
    </PublicSection>
  );
}

function PanelBody({ panel, values, showTab }: { panel: Panel; values: ComparatorValues; showTab?: boolean }) {
  return (
    <div className="savings-card grid gap-6 rounded-[var(--r-4)] border border-[color:var(--rule)] bg-[color:var(--white)] p-5 sm:p-7 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-10">
      <div>
        <p className={cn("text-[13px] font-medium text-[color:var(--faint)]", showTab ? "" : "who-print-tab hidden")}>
          {panel.tab}
        </p>
        <h3 className="mt-1 text-[22px] font-semibold leading-tight text-[color:var(--ink)] sm:text-[26px]">
          {panel.title}
        </h3>
        {panel.lines.map((l) => (
          <p key={l} className="mt-3 max-w-[60ch] text-[16px] leading-relaxed text-[color:var(--slate)]">
            {l}
          </p>
        ))}
      </div>
      <Scene who={panel.key} values={values} />
    </div>
  );
}

function SceneFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-[var(--r-3)] bg-[color:var(--blue-50)] p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium text-[color:var(--slate)]">{label}</p>
        <span className="rounded-full bg-[color:var(--white)] px-2 py-0.5 text-[11px] font-medium text-[color:var(--slate)]">
          {label === "Your numbers" ? "From the calculator" : REPRESENTATIVE_LABEL}
        </span>
      </div>
      <div className="mt-3 rounded-[var(--r-2)] bg-[color:var(--white)] p-3">{children}</div>
    </div>
  );
}

function Row({ left, right, muted }: { left: ReactNode; right?: ReactNode; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-[color:var(--rule)] py-1.5 text-sm first:border-t-0">
      <span className={muted ? "text-[color:var(--slate)]" : "text-[color:var(--ink)]"}>{left}</span>
      {right !== undefined ? <span className="num shrink-0 font-medium text-[color:var(--ink)]">{right}</span> : null}
    </div>
  );
}

function Scene({ who, values }: { who: SavingsWho; values: ComparatorValues }) {
  const result = useMemo(() => compareCosts(comparatorInput(values)), [values]);
  const top = SAMPLE_SHORTLIST[0]!;

  switch (who) {
    case "finance":
      if (result.status === "invalid") return null;
      return (
        <SceneFrame label="Your numbers">
          <Row left="Agency fees" right={formatUsdExact(result.agencyTotalUsd)} />
          <Row
            left="TaaSFlow"
            right={result.status === "ok" ? formatUsdExact(result.taasTotalUsd) : "Quoted"}
          />
        </SceneFrame>
      );
    case "hiring-manager": {
      const req = SAMPLE_SHORTLIST_REQUIREMENTS[0];
      return (
        <SceneFrame label="One requirement, one quote">
          <Row left={req.label} right={top.results[req.key].score} />
          <p className="mt-1 border-l-2 border-[color:var(--blue-600)] pl-3 text-sm text-[color:var(--slate)]">
            {top.results[req.key].evidence}
          </p>
        </SceneFrame>
      );
    }
    case "hr":
      return (
        <SceneFrame label="Agent activity">
          {PREVIEW_AGENT_RUNS.slice(0, 3).map((r) => (
            <Row key={r.agent} left={`${r.agent}: ${r.result}`} right={r.at} />
          ))}
        </SceneFrame>
      );
    case "candidates": {
      const found = SAMPLE_SHORTLIST_REQUIREMENTS.find((q) => q.key === "acute") ?? SAMPLE_SHORTLIST_REQUIREMENTS[1];
      const missing = SAMPLE_SHORTLIST_REQUIREMENTS.find((q) => q.key === "nights") ?? SAMPLE_SHORTLIST_REQUIREMENTS[2];
      return (
        <SceneFrame label="How an application is read">
          <Row left={found.label} />
          <p className="mb-2 border-l-2 border-[color:var(--blue-600)] pl-3 text-sm text-[color:var(--slate)]">
            {top.results[found.key].evidence}
          </p>
          <Row left={missing.label} />
          <p className="border-l-2 border-dashed border-[color:var(--rule-2)] pl-3 text-sm text-[color:var(--slate)]">
            {top.results[missing.key].evidence}
          </p>
        </SceneFrame>
      );
    }
    case "leadership": {
      const signoff = RUN_FLOW_STAGES.find((s) => s.id === "signoff")!;
      return (
        <SceneFrame label={signoff.title}>
          <div className="flex items-center gap-2 pb-2">
            <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[color:var(--ink)]" aria-hidden>
              <svg width="14" height="14" viewBox="0 0 26 26" fill="none" className="text-white">
                <path d="M5 13.5l5 5L21 7.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="text-sm">
              <span className="font-semibold text-[color:var(--ink)]">{SIGNED_WHAT}</span>{" "}
              <span className="num text-[color:var(--slate)]">{PREVIEW_RUN_SIGNED_AT}</span>
            </span>
          </div>
          {SIGNED_ROWS.slice(0, 3).map((r) => (
            <Row key={r.ref} left={`${r.rank}. ${r.ref}`} right={r.score} />
          ))}
        </SceneFrame>
      );
    }
  }
}
