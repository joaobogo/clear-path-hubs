import { Link } from "@tanstack/react-router";
import { useCallback, useRef, useState } from "react";
import { motion } from "motion/react";
import { Pause, Play, RotateCcw, ArrowUpRight } from "lucide-react";
import { RunButton } from "@/components/system/run-button";
import { useCountUpOnView, usePrefersReducedMotion } from "@/lib/motion/use-motion";
import { ConvergenceField } from "@/components/signature/convergence-field";
import { EvidenceStrip, type EvidenceState } from "@/components/signature/evidence-strip";
import { RoleInput } from "@/components/system/role-input";
import { BookCallButton } from "@/components/marketing/book-call-button";
import { offer } from "@/config/offer";
import { HERO_SUBLINE, PRICE_SENTENCE } from "@/config/cta";
import { ROLE_SUGGESTIONS } from "@/config/role-suggestions";
import {
  PREVIEW_RUN_FUNNEL,
  PREVIEW_RUN_SIGNED_AT,
  REPRESENTATIVE_LABEL,
  SAMPLE_SHORTLIST,
  SAMPLE_SHORTLIST_REQUIREMENTS,
  SAMPLE_SHORTLIST_ROLE,
} from "@/lib/previews/representative-fixtures";
import { FIELD_GATES, type Point } from "@/lib/run/field";
import { HeroLanguages } from "@/components/home/hero-languages";
import { cn } from "@/lib/utils";

/**
 * The homepage hero (The Run, cold open). White. Headline, the role input,
 * the top-10 list on the right and the run bar along the bottom. Headline,
 * input and list are real text and readable before any canvas loads; the
 * convergence field is drawn behind this, later, and hidden from assistive
 * tech.
 */

/** A requirement score reads as evidence found, a question to ask, or nothing. */
function evidenceState(score: number): EvidenceState {
  if (score >= 80) return "quote";
  if (score >= 65) return "question";
  return "none";
}

const RUN_COUNTS = PREVIEW_RUN_FUNNEL.map((s) => s.count) as [number, number, number, number];

/**
 * Each row fills once the field's lines are past their last gate, one after
 * another, so the list ranks itself in front of the visitor: a row that has
 * filled rises above the rows still empty, and the order settles on the true
 * ranking as the lines land. At rest (front = 1) every row is full and in
 * rank order, which is also what the server renders.
 */
const FILL_FROM = FIELD_GATES[2];
const FILL_SPAN = (1 - FILL_FROM) * 0.45;
/** The order rows start filling in: not the rank, so the list visibly re-sorts. */
const ARRIVAL = [3, 0, 6, 1, 8, 2, 5, 9, 4, 7] as const;

function fillAt(rowIndex: number, front: number): number {
  if (front >= 1) return 1;
  const slot = ARRIVAL.indexOf(rowIndex as (typeof ARRIVAL)[number]);
  const start =
    FILL_FROM + ((1 - FILL_FROM - FILL_SPAN) * Math.max(0, slot)) / (ARRIVAL.length - 1);
  const t = Math.min(1, Math.max(0, (front - start) / FILL_SPAN));
  return 1 - Math.pow(1 - t, 3);
}

const PROOF = [
  { value: 4, suffix: "", label: "Continents hired across" },
  { value: 8, suffix: "+", label: "Languages recruited in" },
  { value: 500, suffix: "+", label: "Positions run" },
  { value: 0, suffix: "", label: "Positions left unfilled" },
] as const;

/** A proof figure that counts up once, the first time it scrolls into view. */
function ProofFigure({
  value,
  suffix,
  label,
  index,
}: {
  value: number;
  suffix: string;
  label: string;
  index: number;
}) {
  const { ref, display } = useCountUpOnView<HTMLDivElement>(value);
  return (
    <div
      ref={ref}
      className={cn(
        "flex flex-col justify-center gap-1 py-5 pr-4",
        index > 0 && "border-l border-[color:var(--rule)] pl-5",
        index === 2 && "max-lg:border-l-0 max-lg:pl-0",
      )}
    >
      <dd
        className={cn(
          "wide num order-2 text-[40px] font-semibold leading-none tabular-nums sm:text-[52px]",
          index === 3 ? "text-[color:var(--ink)]" : "text-[color:var(--blue-600)]",
        )}
      >
        <span aria-hidden>
          {display}
          {suffix}
        </span>
        <span className="sr-only">
          {value}
          {suffix}
        </span>
      </dd>
      <dt className="narrow order-1 text-[13px] font-medium text-[color:var(--faint)]">{label}</dt>
    </div>
  );
}

export function RunHero({ role, onRun }: { role?: string; onRun?: (role: string) => void }) {
  const roleTitle = role || SAMPLE_SHORTLIST_ROLE;
  const hostRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLElement>(null);
  const rowRefs = useRef<(HTMLLIElement | null)[]>([]);
  // Full counts before scripts run; the field then ticks them in as it draws.
  const [front, setFront] = useState(1);
  const [paused, setPaused] = useState(false);
  const [replay, setReplay] = useState(0);
  const [selectedRef, setSelectedRef] = useState(SAMPLE_SHORTLIST[0]?.ref ?? "");
  // The evidence panel slides in only after a visitor picks a row, never on load.
  const [picked, setPicked] = useState(false);
  const selected = SAMPLE_SHORTLIST.find((candidate) => candidate.ref === selectedRef);
  const reduced = usePrefersReducedMotion();

  // Below 1024 the list sits under the text; the field is confined to the
  // band from just above the list to its last row, so the headline, the
  // paragraph and the input stay on plain white.
  const getFrame = useCallback(() => {
    const host = hostRef.current;
    const list = listRef.current;
    if (!host || !list || host.getBoundingClientRect().width >= 1024) return null;
    const h = host.getBoundingClientRect();
    const l = list.getBoundingClientRect();
    const top = Math.max(0, l.top - h.top - 72);
    return { top, height: l.bottom - h.top - top };
  }, []);

  const getTargets = useCallback((): Point[] => {
    const host = hostRef.current?.getBoundingClientRect();
    if (!host) return [];
    return rowRefs.current.flatMap((li) => {
      if (!li) return [];
      const r = li.getBoundingClientRect();
      return [{ x: r.left - host.left, y: r.top - host.top + r.height / 2 }];
    });
  }, []);
  const [agentsLine, peopleLine] = [
    `${offer.agents} agents open it on ${offer.channels} channels the same day and score every applicant against your rubric.`,
    "Recruiter-reviewed shortlists. Your own ATS. One flat fee.",
  ];

  return (
    <section
      ref={hostRef}
      aria-labelledby="run-hero-title"
      className="run-hero day relative overflow-hidden"
    >
      <ConvergenceField
        seed={roleTitle}
        counts={RUN_COUNTS}
        getTargets={getTargets}
        getFrame={getFrame}
        onFront={setFront}
        stillSrc="/run-field.png"
        paused={paused}
        replay={replay}
      />
      <div className="relative z-10 mx-auto w-full max-w-[calc(var(--max)+2*var(--margin))] px-[var(--margin)]">
        <div className="grid gap-12 pt-14 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-16 lg:pt-20">
          <div className="min-w-0 max-w-[800px]">
            <h1
              id="run-hero-title"
              className="run-hero-heading display text-[36px] text-[color:var(--ink)] [text-wrap:balance] min-[400px]:text-[44px] sm:text-[64px] xl:text-[80px]"
            >
              Post the role. Sourcing agents deliver your shortlist.
            </h1>
            <p className="run-hero-lead mt-6 max-w-[640px] text-[19px] leading-[1.55] text-[color:var(--slate)] sm:text-[21px]">
              {peopleLine}
            </p>
            <p className="run-hero-lead mt-3 max-w-[560px] text-sm leading-relaxed text-[color:var(--slate)]">
              {agentsLine}
            </p>
            <div className="mt-10 max-w-[590px]">
              <RoleInput
                source="home_hero"
                defaultRole={role ?? ""}
                suggestions={ROLE_SUGGESTIONS}
                onRun={onRun}
                className="border-[color:var(--blue-200)] [box-shadow:0_18px_40px_-24px_var(--blue-300)]"
              />
              <p className="mt-3 text-sm leading-relaxed text-[color:var(--slate)]" data-testid="hero-subline">
                {HERO_SUBLINE} {PRICE_SENTENCE}
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link
                to="/how-it-works"
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[color:var(--blue-600)]"
              >
                How a role runs <ArrowUpRight className="size-4" aria-hidden />
              </Link>
              <BookCallButton source="home_hero" />
              {!reduced ? (
                <div
                  className="flex items-center gap-1"
                  role="group"
                  aria-label="Animation controls"
                >
                  <RunButton
                    variant="ghost"
                    size="sm"
                    className="size-11 min-h-11 border-0 p-0"
                    aria-label={paused ? "Play animations" : "Pause animations"}
                    title={paused ? "Play animations" : "Pause animations"}
                    onClick={() => setPaused((value) => !value)}
                  >
                    {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
                  </RunButton>
                  <RunButton
                    variant="ghost"
                    size="sm"
                    className="size-11 min-h-11 border-0 p-0"
                    aria-label="Replay line animation"
                    title="Replay line animation"
                    onClick={() => {
                      setPaused(false);
                      setReplay((value) => value + 1);
                    }}
                  >
                    <RotateCcw className="size-4" />
                  </RunButton>
                </div>
              ) : null}
            </div>
          </div>

          <aside ref={listRef} aria-labelledby="run-hero-list-title" className="min-w-0">
            <div className="flex items-baseline justify-between border-b border-[color:var(--ink)] pb-2">
              <h2
                id="run-hero-list-title"
                className="text-base font-semibold [font-stretch:100%] text-[color:var(--ink)]"
              >
                Top 10 · {SAMPLE_SHORTLIST_ROLE}
              </h2>
              <span className="narrow text-[13px] font-medium text-[color:var(--faint)]">
                {REPRESENTATIVE_LABEL}
              </span>
            </div>
            <ol className="divide-y divide-[color:var(--rule)]">
              {SAMPLE_SHORTLIST.map((c, i) => ({ c, i, fill: fillAt(i, front) }))
                // While the run plays, filled rows rise above empty ones; ties keep rank order.
                .sort((a, b) => b.c.score * b.fill - a.c.score * a.fill || a.i - b.i)
                .map(({ c, i, fill }) => (
                  <motion.li
                    key={c.ref}
                    layout={reduced ? false : "position"}
                    transition={{ duration: 0.32, ease: [0.2, 0, 0, 1] }}
                    ref={(el) => {
                      rowRefs.current[i] = el;
                    }}
                    className="relative h-11"
                    data-filled={fill >= 1 ? "true" : "false"}
                  >
                    <RunButton
                      variant="ghost"
                      size="sm"
                      aria-pressed={selectedRef === c.ref}
                      aria-label={`View evidence for ${c.ref.replace(/^Example candidate /, "Candidate ")}`}
                      onClick={() => {
                        setSelectedRef(c.ref);
                        setPicked(true);
                      }}
                      className={cn(
                        "hero-candidate h-11 w-full min-h-11 justify-start gap-3 rounded-none border-0 px-0",
                        selectedRef === c.ref && "is-selected",
                        fill < 1 && "is-filling",
                      )}
                    >
                      <span className="narrow num w-5 text-[13px] font-medium text-[color:var(--faint)]">
                        {c.rank}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[15px] text-[color:var(--ink)]">
                        {c.ref.replace(/^Example candidate /, "Candidate ")}
                      </span>
                      <EvidenceStrip
                        size="table"
                        states={SAMPLE_SHORTLIST_REQUIREMENTS.map((q) =>
                          evidenceState(c.results[q.key].score),
                        )}
                      />
                      <span className="wide num w-8 text-right text-[15px] font-semibold tabular-nums text-[color:var(--ink)]">
                        {Math.round(c.score * fill)}
                      </span>
                    </RunButton>
                    <span
                      aria-hidden
                      className="hero-score-bar"
                      style={{ width: `${c.score * fill}%` }}
                    />
                  </motion.li>
                ))}
            </ol>
            <div
              className="hero-evidence mt-3 min-h-[148px] border-l-2 border-primary p-4"
              aria-live="polite"
              aria-atomic="true"
            >
              <div key={selectedRef} className={cn(picked && !reduced && "hero-evidence-in")}>
                <p className="text-xs font-semibold text-[color:var(--blue-600)]">
                  {selected?.ref.replace(/^Example candidate /, "Candidate ")} · evidence from the
                  CV
                </p>
                <p className="mt-2 whitespace-normal text-sm font-normal leading-relaxed text-[color:var(--ink)]">
                  {selected?.results.licence.evidence}
                </p>
              </div>
            </div>
            <p className="mt-3 text-sm text-[color:var(--slate)]">
              <Link
                to="/sample-shortlist"
                className="inline-flex min-h-11 items-center font-medium text-[color:var(--blue-600)] underline underline-offset-4"
              >
                See a sample top 10
              </Link>
              <span className="ml-2 text-[color:var(--faint)]">with every quote.</span>
            </p>
          </aside>
        </div>

        {/* Proof bar: track record, not a sample funnel. */}
        <div className="hero-proof mt-14 border-t border-[color:var(--ink)] pt-4">
          <p className="narrow text-[13px] font-semibold uppercase tracking-[0.12em] text-[color:var(--blue-600)]">
            Proof of concept
          </p>
          <dl
            aria-label="Track record"
            className="mt-2 grid min-h-[112px] grid-cols-2 lg:grid-cols-4"
          >
            {PROOF.map((item, i) => (
              <ProofFigure key={item.label} index={i} {...item} />
            ))}
          </dl>
          <HeroLanguages paused={paused} />
        </div>
      </div>
    </section>
  );
}
