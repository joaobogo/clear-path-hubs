// "Where we are" role progress — a five-stage tracker in client language.
//
// Briefed > Sourcing > Screening > Shortlist > Offer
//
// RULES:
//  - Client vocabulary only. No canonical states, score runs, integrity status.
//  - A stage only gets a date when a real record proves it was entered.
//  - Pure module: no server imports, safe on both sides.

import { formatDate } from "@/lib/format/datetime";


export const ROLE_PROGRESS_STAGES = [
  "briefed",
  "sourcing",
  "screening",
  "shortlist",
  "offer",
] as const;

export type RoleProgressStage = (typeof ROLE_PROGRESS_STAGES)[number];

export const ROLE_PROGRESS_LABELS: Record<RoleProgressStage, string> = {
  briefed: "Briefed",
  sourcing: "Sourcing",
  screening: "Screening",
  shortlist: "Shortlist",
  offer: "Offer",
};

export const ROLE_PROGRESS_HINTS: Record<RoleProgressStage, string> = {
  briefed: "Role details confirmed with your team",
  sourcing: "We're reaching out to candidates",
  screening: "Candidates are being reviewed against your brief",
  shortlist: "Shortlisted candidates are with you",
  offer: "An offer is in play",
};

export type RoleProgressInput = {
  /** Position status (active | approved | draft | paused | closed | archived). */
  status: string;
  /** When the role was created / brief captured. */
  briefedAt?: string | null;
  /** When sourcing started — published or first outreach. */
  sourcingStartedAt?: string | null;
  /** First time a candidate was screened for this role. */
  screeningStartedAt?: string | null;
  /** First time a candidate reached your shortlist. */
  shortlistStartedAt?: string | null;
  /** First time a candidate reached offer. */
  offerStartedAt?: string | null;
};

export type RoleProgressStep = {
  key: RoleProgressStage;
  label: string;
  hint: string;
  state: "done" | "current" | "upcoming";
  enteredAt: string | null;
  /** Whole days spent in this stage (completed stages) or so far (current). */
  daysInStage: number | null;
  /**
   * True when the recorded date is earlier than the stage that produced it.
   * The date is still shown, but never a derived "N days" relation from it —
   * a contradiction is surfaced, not silently smoothed over.
   */
  dateAnomaly: boolean;
};

export type RoleProgress = {
  steps: RoleProgressStep[];
  currentIndex: number;
  currentLabel: string;
  /** ISO date the current stage was entered, when known. */
  currentEnteredAt: string | null;
  /** True when the role is paused/closed — the tracker is frozen. */
  inactive: boolean;
  /** Whole days in the current stage, when the entry date is known. */
  daysInCurrentStage: number | null;
  /** Short caption, e.g. "Screening since 12 Mar · 5 days". */
  caption: string;
  /** Latest date any stage recorded — the role's real last movement. */
  lastUpdateAt: string | null;
  /** Stages whose recorded date contradicts the stage order. */
  anomalies: RoleProgressStage[];
};


const DAY_MS = 86_400_000;

function dayStart(iso: string): number {
  const d = new Date(iso);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Whole calendar days between two timestamps; null when either is unknown. */
function wholeDays(from: string | null, to: string | null): number | null {
  if (!from || !to) return null;
  const a = dayStart(from);
  const b = dayStart(to);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.max(0, Math.round((b - a) / DAY_MS));
}

/**
 * The one workspace date format, always with the year ("12 Mar 2026"). A
 * year-less variant made "Offer since 14 Aug" disagree with "14 Aug 2026"
 * printed two rows below it.
 */
export function formatStageDate(iso: string | null | undefined, _now: Date = new Date()): string {
  return formatDate(iso, "");
}


/** Stage ages beyond this many days are not shown as a count (see caption). */
export const STAGE_AGE_WINDOW_DAYS = 30;

export function computeRoleProgress(
  input: RoleProgressInput,
  now: Date = new Date(),
): RoleProgress {
  const status = (input.status ?? "").toLowerCase();
  const inactive = ["paused", "closed", "archived"].includes(status);
  const isDraft = status === "draft";

  // Dates are taken exactly as recorded. Nothing is back-filled from a later
  // stage: an out-of-order date is a data fault to surface, not to smooth over.
  const dates: Record<RoleProgressStage, string | null> = {
    briefed: input.briefedAt ?? null,
    sourcing: isDraft ? null : (input.sourcingStartedAt ?? null),
    screening: input.screeningStartedAt ?? null,
    shortlist: input.shortlistStartedAt ?? null,
    offer: input.offerStartedAt ?? null,
  };

  // Current stage = furthest stage with a real date (draft roles stay on Briefed).
  // This derives from pipeline/blueprint dates only — never from lifecycle status.
  let currentIndex = 0;
  if (!isDraft) {
    for (let i = ROLE_PROGRESS_STAGES.length - 1; i >= 0; i -= 1) {
      if (dates[ROLE_PROGRESS_STAGES[i]]) {
        currentIndex = i;
        break;
      }
    }
  }

  const anomalies: RoleProgressStage[] = [];
  const steps: RoleProgressStep[] = ROLE_PROGRESS_STAGES.map((key, i) => {
    const enteredAt = i <= currentIndex ? dates[key] : null;
    // The latest date recorded by any earlier stage. A stage entered before
    // that is impossible, so its derived durations are withheld.
    const priorKnown = ROLE_PROGRESS_STAGES.slice(0, i)
      .map((k) => dates[k])
      .filter((v): v is string => Boolean(v))
      .sort()
      .pop() ?? null;
    const anomaly =
      !!enteredAt && !!priorKnown && dayStart(enteredAt) < dayStart(priorKnown);
    if (anomaly) anomalies.push(key);
    const nextEntered = i < currentIndex ? dates[ROLE_PROGRESS_STAGES[i + 1]] : null;
    const until = i === currentIndex ? now.toISOString() : nextEntered;
    // Exactly one badge per row: done | current | upcoming, decided by index.
    const state: "done" | "current" | "upcoming" =
      i < currentIndex ? "done" : i === currentIndex ? "current" : "upcoming";
    return {
      key,
      label: ROLE_PROGRESS_LABELS[key],
      hint: ROLE_PROGRESS_HINTS[key],
      state,
      enteredAt,
      daysInStage: anomaly ? null : wholeDays(enteredAt, until),
      dateAnomaly: anomaly,
    };
  });

  const currentLabel = ROLE_PROGRESS_LABELS[ROLE_PROGRESS_STAGES[currentIndex]];
  const currentEnteredAt = dates[ROLE_PROGRESS_STAGES[currentIndex]];
  const since = formatStageDate(currentEnteredAt, now);
  const lastUpdateAt =
    ROLE_PROGRESS_STAGES.map((k) => dates[k])
      .filter((v): v is string => Boolean(v))
      .sort()
      .pop() ?? null;

  let caption: string;
  if (status === "paused") caption = `Paused at ${currentLabel.toLowerCase()}`;
  else if (status === "closed" || status === "archived") caption = "Role closed";
  else if (isDraft) caption = "Brief in progress";
  else caption = since ? `${currentLabel} since ${since}` : currentLabel;

  const daysInCurrentStage = steps[currentIndex]?.daysInStage ?? null;
  // The day count only while it is news. Past STAGE_AGE_WINDOW_DAYS a
  // "126 days in stage" reads as an alarm on a role that is simply settled
  // (review 18 Dec, round 3): the calm "Offer since 14 Aug" says it all.
  if (
    !inactive &&
    !isDraft &&
    since &&
    daysInCurrentStage != null &&
    daysInCurrentStage <= STAGE_AGE_WINDOW_DAYS
  ) {
    caption = `${currentLabel} since ${since} · ${
      daysInCurrentStage === 1 ? "1 day" : `${daysInCurrentStage} days`
    } in stage`;
  }

  return {
    steps,
    currentIndex,
    currentLabel,
    currentEnteredAt,
    daysInCurrentStage,
    inactive,
    caption,
    lastUpdateAt,
    anomalies,
  };

}
