import { useEffect, useRef, useState } from "react";
import {
  ClipboardList,
  Check,
  ListOrdered,
  Play,
  Radar,
  ScanSearch,
  UserCheck,
} from "lucide-react";
import { usePrefersReducedMotion } from "@/lib/motion/use-motion";
import { SHORTLIST_SIZE } from "@/config/offer-facts";
import { cn } from "@/lib/utils";

/**
 * Talent as a Service, one role from brief to shortlist, in five stages.
 *
 * Motion contract: the finished diagram is the server render and what a
 * visitor sees with no script or with reduced motion. When the diagram first
 * scrolls into view from below, the stages light up one after another and the
 * rail fills; it then rests on the finished state. "Play again" replays it.
 * No loop, no timers once the run ends, nothing runs in a hidden tab.
 *
 * All candidate and role details are example data, labelled as such.
 */

const STAGE_MS = 1500;

const CHANNELS = [
  "Professional networks",
  "Talent network",
  "Past finalists",
  "Niche communities",
  "Public signals",
  "Job board",
] as const;

const SHORTLIST = [
  { name: "Candidate A", score: 91 },
  { name: "Candidate B", score: 87 },
  { name: "Candidate C", score: 84 },
] as const;

type Stage = {
  key: string;
  title: string;
  body: string;
  icon: typeof ClipboardList;
};

export const TAAS_STAGES: readonly Stage[] = [
  {
    key: "intake",
    title: "Intake",
    body: "You describe the role. It becomes a brief with must-haves, deal-breakers and weights you approve.",
    icon: ClipboardList,
  },
  {
    key: "agents",
    title: "Agents search every channel",
    body: "Agents search networks, communities, past finalists and inbound applicants against the same brief.",
    icon: Radar,
  },
  {
    key: "scoring",
    title: "Evidence-based scoring",
    body: "Each requirement gets a verdict and the line from the CV that supports it.",
    icon: ScanSearch,
  },
  {
    key: "review",
    title: "Recruiter review",
    body: "A person checks every shortlist, resolves flags and can overrule the score with a reason.",
    icon: UserCheck,
  },
  {
    key: "shortlist",
    title: `Top-${SHORTLIST_SIZE} shortlist`,
    body: `Up to ${SHORTLIST_SIZE} ranked candidates in your workspace, each with the evidence behind the score.`,
    icon: ListOrdered,
  },
] as const;

const LAST = TAAS_STAGES.length - 1;

export function TaasWorkflow({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  // null = finished state (server render, no script, reduced motion, at rest).
  const [step, setStep] = useState<number | null>(null);
  const [runId, setRunId] = useState(0);

  // First play: only when the diagram arrives from below the fold.
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced || typeof IntersectionObserver === "undefined") return;
    const box = el.getBoundingClientRect();
    if (box.top < window.innerHeight && box.bottom > 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        setRunId((n) => n + 1);
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);

  // One run: step through the stages, then rest on the finished state.
  useEffect(() => {
    if (runId === 0 || reduced) return;
    if (typeof document !== "undefined" && document.hidden) return;
    let i = 0;
    setStep(0);
    const timer = window.setInterval(() => {
      i += 1;
      if (i > LAST || document.hidden) {
        window.clearInterval(timer);
        setStep(null);
        return;
      }
      setStep(i);
    }, STAGE_MS);
    return () => window.clearInterval(timer);
  }, [runId, reduced]);

  useEffect(() => {
    if (reduced) setStep(null);
  }, [reduced]);

  const playing = step !== null;
  const fill = playing ? step / LAST : 1;

  return (
    <figure
      ref={ref}
      className={cn(
        "relative rounded-2xl border border-[color:var(--rule)] bg-[color:var(--background)] p-5 sm:p-8",
        className,
      )}
      aria-labelledby="taas-workflow-caption"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p id="taas-workflow-caption" className="text-sm font-semibold text-[color:var(--ink)]">
          One role, from brief to shortlist
        </p>
        <div className="flex items-center gap-3">
          <span className="rounded-full border border-[color:var(--rule)] px-2.5 py-0.5 text-[11px] font-medium text-[color:var(--slate)]">
            Example data
          </span>
          {!reduced ? (
            <button
              type="button"
              onClick={() => setRunId((n) => n + 1)}
              disabled={playing}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-[color:var(--blue-600)] hover:bg-[color:var(--blue-50)] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-focus-ring)]"
            >
              <Play className="h-3.5 w-3.5" aria-hidden />
              {playing ? "Playing" : "Play again"}
            </button>
          ) : null}
        </div>
      </div>

      <ol className="relative mt-8 grid gap-6 lg:grid-cols-5 lg:gap-4">
        {/* Rail: vertical on phones, horizontal on large screens. */}
        <span
          aria-hidden
          className="absolute left-[19px] top-2 bottom-2 w-px bg-[color:var(--rule)] lg:left-5 lg:right-5 lg:top-[19px] lg:bottom-auto lg:h-px lg:w-auto"
        />
        <span
          aria-hidden
          className="taas-rail-fill absolute left-[19px] top-2 bottom-2 w-px origin-top bg-[color:var(--blue-600)] lg:left-5 lg:right-5 lg:top-[19px] lg:bottom-auto lg:h-px lg:w-auto lg:origin-left"
          style={{ ["--taas-fill" as string]: String(fill) }}
        />
        {TAAS_STAGES.map((stage, i) => {
          const state = !playing ? "done" : i < step ? "done" : i === step ? "active" : "next";
          const Icon = stage.icon;
          return (
            <li
              key={stage.key}
              data-stage-state={state}
              className="taas-stage relative grid content-start grid-cols-[40px_minmax(0,1fr)] gap-4 lg:grid-cols-1 lg:gap-3"
            >
              <span
                className={cn(
                  "relative z-10 flex h-10 w-10 items-center justify-center rounded-full border bg-[color:var(--background)] transition-colors duration-300 motion-reduce:transition-none",
                  state === "next"
                    ? "border-[color:var(--rule)] text-[color:var(--faint)]"
                    : "border-[color:var(--blue-600)] text-[color:var(--blue-600)]",
                  state === "active" &&
                    "bg-[color:var(--blue-50)] ring-4 ring-[color:var(--blue-50)]",
                )}
              >
                <Icon className="h-4.5 w-4.5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--faint)]">
                  Stage {i + 1}
                </p>
                <h3 className="mt-1 text-base font-semibold leading-snug text-[color:var(--ink)]">
                  {stage.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[color:var(--slate)]">
                  {stage.body}
                </p>
                <div
                  className="taas-artefact mt-4"
                  data-artefact-state={state}
                  aria-hidden={state === "next" ? true : undefined}
                >
                  <StageArtefact stageKey={stage.key} />
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

function StageArtefact({ stageKey }: { stageKey: string }) {
  const card =
    "rounded-lg border border-[color:var(--rule)] bg-[color:var(--brand-paper,var(--background))] p-3 text-xs text-[color:var(--ink)]";
  switch (stageKey) {
    case "intake":
      return (
        <div className={card}>
          <p className="font-semibold">Senior Account Executive</p>
          <ul className="mt-2 space-y-1.5">
            {["Must-haves", "Deal-breakers", "Weights"].map((row, i) => (
              <li
                key={row}
                className="taas-line flex items-center gap-1.5"
                style={{ ["--line-i" as string]: i }}
              >
                <Check className="h-3 w-3 text-[color:var(--blue-600)]" aria-hidden />
                {row} approved
              </li>
            ))}
          </ul>
        </div>
      );
    case "agents":
      return (
        <ul className="flex flex-wrap gap-1.5">
          {CHANNELS.map((c, i) => (
            <li
              key={c}
              className="taas-chip rounded-full border border-[color:var(--blue-600)]/30 bg-[color:var(--blue-50)] px-2 py-0.5 text-[11px] font-medium text-[color:var(--ink)]"
              style={{ ["--line-i" as string]: i }}
            >
              {c}
            </li>
          ))}
        </ul>
      );
    case "scoring":
      return (
        <div className={card}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold">New-logo sales</span>
            <span className="rounded bg-[color:var(--blue-600)] px-1.5 py-0.5 text-[10px] font-semibold text-white">
              Met
            </span>
          </div>
          <p className="taas-line mt-2 border-l-2 border-[color:var(--blue-600)] pl-2 italic text-[color:var(--slate)]">
            “Opened 14 new accounts in 2025, 9 in the mid-market.”
          </p>
          <p className="mt-1.5 text-[10px] text-[color:var(--faint)]">Read from: CV</p>
        </div>
      );
    case "review":
      return (
        <div className={cn(card, "flex items-center gap-2.5")}>
          <svg
            viewBox="0 0 24 24"
            className="taas-check h-6 w-6 shrink-0 text-[color:var(--blue-600)]"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} />
          </svg>
          <span>
            <span className="block font-semibold">Recruiter reviewed</span>
            <span className="text-[color:var(--slate)]">2 flags resolved</span>
          </span>
        </div>
      );
    case "shortlist":
      return (
        <ol className={cn(card, "space-y-1.5")}>
          {SHORTLIST.map((c, i) => (
            <li
              key={c.name}
              className="taas-line flex items-center justify-between gap-2"
              style={{ ["--line-i" as string]: i }}
            >
              <span>
                <span className="mr-1.5 text-[color:var(--faint)]">{i + 1}</span>
                {c.name}
              </span>
              <span className="font-semibold tabular-nums text-[color:var(--blue-600)]">
                {c.score}
              </span>
            </li>
          ))}
          <li className="text-[color:var(--faint)]">and up to {SHORTLIST_SIZE - 3} more</li>
        </ol>
      );
    default:
      return null;
  }
}
