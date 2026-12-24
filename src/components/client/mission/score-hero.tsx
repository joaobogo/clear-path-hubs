import type React from "react";
import { Quote } from "lucide-react";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { RadarOrb } from "./radar-orb";
import { ScoreRing, ringTone } from "./score-ring";
import { evidenceQuotes, profileEvidenceCount } from "./candidate-evidence-model";

/**
 * Round 3 · candidate profile score hero, switch on (report 18 Dec, item 5):
 * score ring, band, ONE count and up to three evidence quotes, all from the
 * candidate's own data. The full breakdown sits behind "How the score is
 * made" further down. The small orb here is the page's one Radar presence.
 */
export function MissionScoreHero({
  candidate,
  keyHint,
  evidenceBelow = false,
}: {
  candidate: ClientCandidateDTO;
  /**
   * The "Why this score" card sits right under the hero (wave 5): the quotes
   * and the count live there once, so the hero keeps the ring and band only.
   */
  evidenceBelow?: boolean;
  /** "Keys: S shortlist · N not a fit · → next", when keys apply. */
  keyHint?: string | null;
}) {
  const fit = candidate.fit;
  const decided = candidate.stage === "hired" || candidate.stage === "not_moving_forward";
  const role = candidate.position?.title ?? "this role";
  if (!fit.assessed) {
    return (
      <section className="mc-card mc-score-hero p-5 sm:p-6" aria-labelledby="score-hero-heading" data-score-hero="true">
        <p className="mc-eyebrow flex items-center gap-2">
          <RadarOrb size="S" state="working" /> Deep Search Radar · fit for {role}
        </p>
        <h2 id="score-hero-heading" className="mt-3 text-2xl font-semibold tracking-tight">
          Assessment in review
        </h2>
        <p className="mt-1 text-sm" style={{ color: "var(--mc-text-2)" }}>
          We're finishing this candidate's assessment. The fit verdict and its evidence appear here once our team
          approves it.
        </p>
      </section>
    );
  }
  const count = profileEvidenceCount(candidate.requirement_rows);
  const quotes = evidenceBelow ? [] : evidenceQuotes(candidate, 3);
  return (
    <section className="mc-card mc-score-hero p-5 sm:p-6" aria-labelledby="score-hero-heading" data-score-hero="true">
      <p className="mc-eyebrow flex items-center gap-2">
        <RadarOrb size="S" state="done" /> Deep Search Radar · fit for {role}
      </p>
      <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start">
        <ScoreRing score={candidate.score} size={96} tone={ringTone(fit.accent)} />
        <div className="min-w-0 flex-1">
          <h2 id="score-hero-heading" className="text-2xl font-semibold tracking-tight" style={{ color: "var(--mc-text)" }}>
            {fit.headline}
          </h2>
          {!decided && fit.recommendation ? (
            <p className="mt-0.5 text-sm font-medium" style={{ color: "var(--mc-text-2)" }}>
              {fit.recommendation}
            </p>
          ) : null}
          {/* With the evidence card below, its tally is the one count
              (wave 5 QA: "4 of 6 requirements evidenced" here and "3 of 6
              must-haves met" right under it read as two answers). */}
          {count.line && !evidenceBelow ? (
            <p className="mt-2 text-sm" style={{ color: "var(--mc-muted)" }} data-testid="profile-evidence-count">
              {count.line}
            </p>
          ) : null}
        </div>
      </div>
      {quotes.length > 0 ? (
        <ul className="mt-5 space-y-3" aria-label="Evidence behind the score">
          {quotes.map((q) => (
            <li key={q.id} className="mc-quote">
              <Quote className="mc-quote__mark h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-sm" style={{ color: "var(--mc-text)" }}>
                  “{q.quote}”
                </p>
                <p className="mt-0.5 text-xs" style={{ color: "var(--mc-muted)" }}>
                  {q.requirement}
                  {q.source ? ` · ${q.source}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : candidate.summary && !evidenceBelow ? (
        <p className="mt-4 text-sm leading-relaxed" style={{ color: "var(--mc-text-2)" }}>
          {candidate.summary}
        </p>
      ) : null}
      {keyHint ? (
        <p className="mc-key-hint mt-4 hidden md:block">
          {keyHint}
        </p>
      ) : null}
    </section>
  );
}

/**
 * The full score table and requirement groups, folded (round 3): closed by
 * default, opened by the reader. A native disclosure, so it works without
 * script and never animates the page height.
 */
export function HowScoreIsMade({ children }: { children: React.ReactNode }) {
  return (
    <details className="mc-disclosure" data-how-score="true">
      <summary className="mc-disclosure__summary">
        <span className="text-sm font-semibold">How the score is made</span>
        <span className="text-xs" style={{ color: "var(--mc-muted)" }}>
          Every requirement, its points and the reasons behind them
        </span>
      </summary>
      <div className="mc-disclosure__body">{children}</div>
    </details>
  );
}
