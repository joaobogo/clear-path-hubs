import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { RequirementRowView } from "@/components/client/candidate-detail/evidence";
import { CandidateScoreBadge } from "@/components/client/candidate-score-badge";
import { CandidatePrimaryAction } from "@/components/client/candidate-primary-action";
import { DealbreakerWarnings } from "@/components/client/dealbreaker-warning";
import { UnicornMarker } from "@/components/unicorn-marker";
import { candidateLineFor } from "@/lib/client-fit-presentation";
import { formatDateTime } from "@/lib/format/datetime";
import {
  REVEAL_EYEBROW,
  RING_C,
  RING_R,
  revealHeadline,
  revealSteps,
  ringOffset,
} from "@/lib/client/scoring-reveal";
import { Card } from "./card";
import { SecondaryButton } from "./buttons";

/** How long the ring takes to fill before the finished state shows. */
const PLAY_MS = 1800;

function reducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Screen 7 (spec 9A). Plays back Deep Search Radar's finished assessment of
 * one new candidate, then offers the existing decision action. Every value is
 * the candidate list's own DTO: published score, fit_label, requirement_rows
 * rendered by the candidate page's RequirementRowView, human_review, and the
 * sanitized deal-breaker warnings.
 */
export function ScoringReveal(props: {
  candidate: ClientCandidateDTO;
  orgId: string;
  position: number;
  total: number;
  rank: number | null;
  /** Static final view: reduced motion, storage unavailable, or already played. */
  staticView: boolean;
  onNext: (() => void) | null;
}) {
  const c = props.candidate;
  const [finished, setFinished] = useState(props.staticView);
  const [filled, setFilled] = useState(props.staticView);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (props.staticView || reducedMotion()) {
      setFinished(true);
      setFilled(true);
      return;
    }
    setFinished(false);
    setFilled(false);
    // Start from an empty ring, then let the transition fill it.
    const a = window.setTimeout(() => setFilled(true), 60);
    const b = window.setTimeout(() => setFinished(true), PLAY_MS);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [c.match_id, props.staticView, run]);

  const steps = revealSteps(c);
  const roleId = c.position?.id ?? null;
  const shortlistSearch = roleId ? { position: roleId } : {};
  const line = candidateLineFor(c.candidate);

  return (
    <Card emphasis="hero" className="p-5 sm:p-8" aria-labelledby="reveal-title" data-reveal={finished ? "finished" : "playing"}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mc-eyebrow flex items-center gap-2">
            <span className="mc-live-dot" aria-hidden="true" />
            {REVEAL_EYEBROW}
          </p>
          <h1 id="reveal-title" className="mt-2 text-2xl font-semibold leading-tight sm:text-3xl" aria-live="polite">
            {revealHeadline(c.fit_label, finished)}
          </h1>
          <p className="mt-1 text-sm" style={{ color: "var(--mc-muted)" }}>
            {[c.position?.title, `${props.position} of ${props.total} new ${props.total === 1 ? "candidate" : "candidates"}`]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SecondaryButton onClick={() => setRun((r) => r + 1)} disabled={props.staticView}>
            Replay
          </SecondaryButton>
          <Link to="/client/candidates" search={shortlistSearch as never} className="mc-btn mc-btn--secondary">
            Skip to shortlist
          </Link>
        </div>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[260px_minmax(0,300px)_1fr]">
        <section className="mc-card p-4" aria-labelledby="reveal-steps">
          <h2 id="reveal-steps" className="text-sm font-semibold">
            What Deep Search Radar did
          </h2>
          {steps.length > 0 ? (
            <ol className="mt-3 space-y-2 text-[13px]">
              {steps.map((s) => (
                <li key={s.key}>
                  <span className="block" style={{ color: "var(--mc-text-2)" }}>
                    {s.label}
                  </span>
                  <time dateTime={s.at} className="mc-num text-xs" style={{ color: "var(--mc-faint)" }}>
                    {formatDateTime(s.at)}
                  </time>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-sm" style={{ color: "var(--mc-muted)" }}>
              No step times were recorded for this candidate.
            </p>
          )}
        </section>

        <section className="flex flex-col items-center gap-3 text-center" aria-label="Score">
          <div className="relative" style={{ width: 232, height: 232 }}>
            <svg viewBox="0 0 232 232" width="232" height="232" aria-hidden="true">
              <circle cx="116" cy="116" r={RING_R} fill="none" stroke="var(--mc-track)" strokeWidth="16" />
              <circle
                cx="116"
                cy="116"
                r={RING_R}
                fill="none"
                stroke="var(--mc-blue)"
                strokeWidth="16"
                strokeLinecap="round"
                strokeDasharray={RING_C}
                strokeDashoffset={filled ? ringOffset(c.score) : RING_C}
                transform="rotate(-90 116 116)"
                className="mc-score-ring"
              />
            </svg>
            <div className="absolute inset-0 grid place-items-center">
              <span className="mc-num text-5xl font-semibold" style={{ color: "var(--mc-text)" }}>
                {typeof c.score === "number" ? Math.round(c.score) : "—"}
              </span>
            </div>
          </div>
          <CandidateScoreBadge
            score={c.score}
            fitLabel={c.fit_label}
            cvOnly={c.cv_only}
            humanReviewed={c.human_review?.reviewed}
            hideScore
          />
          <div>
            <p className="text-lg font-semibold" style={{ color: "var(--mc-text)" }}>
              {c.candidate.display_name}
              <UnicornMarker unicorn={c.unicorn} />
            </p>
            {line ? (
              <p className="text-sm" style={{ color: "var(--mc-muted)" }}>
                {line}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {c.human_review?.reviewed && c.human_review.statement ? (
              <span className="mc-mini-chip">{c.human_review.statement}</span>
            ) : null}
            {c.source_trace?.source_label ? <span className="mc-mini-chip">{c.source_trace.source_label}</span> : null}
          </div>
        </section>

        <section className="mc-card p-4" aria-labelledby="reveal-evidence">
          <h2 id="reveal-evidence" className="mc-eyebrow">
            Must-haves · evidence
          </h2>
          {/* Same <ul> + RequirementRowView (<li>) markup as the detail page. */}
          <ul className="mc-reveal-rows mt-3 list-none space-y-2" data-finished={finished ? "" : undefined}>
            {c.requirement_rows.map((r, i) => (
              <RequirementRowView key={`${r.label}-${i}`} row={r} />
            ))}
          </ul>
        </section>
      </div>

      {finished ? (
        <div className="mc-card mc-card--needs-you mt-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            {props.rank != null ? (
              <p className="font-semibold" style={{ color: "var(--mc-green-ink)" }}>
                Added to your shortlist at #{props.rank}.
              </p>
            ) : null}
            <p className="text-sm" style={{ color: "var(--mc-text-2)" }}>
              Every must-have checked against the CV and screening answers, then reviewed by a senior recruiter.
            </p>
            <DealbreakerWarnings warnings={c.dealbreaker_warnings} score={c.score} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CandidatePrimaryAction
              orgId={props.orgId}
              matchId={c.match_id}
              stage={c.stage}
              candidateName={c.candidate.display_name}
              fitLabel={c.fit_label}
              score={c.score}
            />
            {props.onNext ? (
              <SecondaryButton onClick={props.onNext}>Next new candidate</SecondaryButton>
            ) : null}
            <Link to="/client/candidates" search={shortlistSearch as never} className="mc-btn mc-btn--secondary">
              See full shortlist
            </Link>
          </div>
        </div>
      ) : null}
    </Card>
  );
}
