/**
 * What the top of the role page says with the client experience switch on
 * (QA review 3, H3 and "live role page").
 *
 * Pure, so the rules can be tested per state. Every number is one the role
 * page already has: getClientPositionDetail's summary, its waiting-on-you
 * count, the role progress (computeRoleProgress) and the launch stages
 * (computeRoleLaunchState). Nothing is counted a new way.
 */
import type { OrbState } from "@/components/client/mission/radar-orb";
import type { LaunchStage } from "@/lib/role-launch";

/** A role the client saved but has not sent: nothing runs until they do. */
export function isDraftRole(status: string | null | undefined): boolean {
  return String(status ?? "").toLowerCase() === "draft";
}

/** A role whose search is running (the same "active" the Roles list counts). */
export function isLiveRole(status: string | null | undefined): boolean {
  return String(status ?? "").toLowerCase() === "active";
}

export const DRAFT_ROLE_LINE = "Draft — nothing is running yet. Finish the role and deploy when ready.";

/** An archived role: nothing runs until the client restores it (QA 18 Dec, finding 2). */
export function isArchivedRole(status: string | null | undefined): boolean {
  return String(status ?? "").trim().toLowerCase() === "archived";
}

export const ARCHIVED_ROLE_LINE = "Archived — nothing is running. Restore it to pick up where you left off.";

/**
 * A role the client sent and TaaSFlow has not yet reviewed (QA 18 Dec,
 * finding 3). Approved and needs-clarification roles say their own thing.
 */
export function isUnderReviewRole(status: string | null | undefined): boolean {
  const s = String(status ?? "").trim().toLowerCase();
  return s === "submitted" || s === "under_review";
}

/**
 * The one line under the radar while a role is under review: what happens
 * next. Once the blueprint is ready the email promise is already kept, so it
 * is not repeated.
 */
export function reviewNextLine(blueprintReady: boolean): string {
  return blueprintReady
    ? "We review your role within 1 business day, then sourcing starts."
    : "We review your role within 1 business day. You'll get an email when the blueprint is ready.";
}

export type LiveRadarInput = {
  /** The page's own "Waiting on you" number. */
  waitingOnYou: number | null | undefined;
  /**
   * Its parts (src/lib/kpis/waiting-on-you.ts), when known: candidates to
   * review and interview feedback due. Anything left over (the blueprint to
   * confirm) stays "1 decision waiting on you". Live finding 24 Dec: 3 to
   * review + 3 feedback read "6 decisions waiting on you".
   */
  toReview?: number | null;
  feedbackDue?: number | null;
  offers?: number | null;
  interviewing?: number | null;
  shortlisted?: number | null;
  /** summary.delivered + shortlisted + interviewing + offers. */
  inProgress?: number | null;
  hires?: number | null;
  openings?: number | null;
  /** Days the role has been at the offer stage (progress step "offer"), if known. */
  offerDays?: number | null;
  /** The summary's own pipeline sentence, used when there is nothing to count. */
  pipelineLine?: string | null;
};

export type LiveRadarHeader = { line: string; orb: OrbState };

const num = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/**
 * One line: what Deep Search Radar found and what it needs from the client,
 * most urgent first, at most three parts ("6 decisions waiting on you · 2
 * offers out for 126 days").
 */
export function liveRoleRadarHeader(input: LiveRadarInput): LiveRadarHeader {
  const waiting = num(input.waitingOnYou);
  const offers = num(input.offers);
  const interviewing = num(input.interviewing);
  const shortlisted = num(input.shortlisted);
  const inProgress = num(input.inProgress);
  const hires = num(input.hires);
  const openings = num(input.openings);
  const offerDays = num(input.offerDays);

  const parts: string[] = [];
  if (input.toReview != null || input.feedbackDue != null) {
    const toReview = Math.min(num(input.toReview), waiting);
    const feedback = Math.min(num(input.feedbackDue), waiting - toReview);
    const other = waiting - toReview - feedback;
    if (toReview > 0) parts.push(`${toReview} ${plural(toReview, "candidate", "candidates")} to review`);
    if (feedback > 0) parts.push(`${feedback} ${plural(feedback, "needs", "need")} your feedback`);
    if (other > 0) parts.push(`${other} ${plural(other, "decision", "decisions")} waiting on you`);
  } else if (waiting > 0) {
    parts.push(`${waiting} ${plural(waiting, "decision", "decisions")} waiting on you`);
  }
  if (offers > 0) {
    const out = `${offers} ${plural(offers, "offer", "offers")} out`;
    parts.push(offerDays > 0 ? `${out} for ${offerDays} ${plural(offerDays, "day", "days")}` : out);
  }
  if (interviewing > 0) parts.push(`${interviewing} in interviews`);
  if (parts.length < 3 && shortlisted > 0) parts.push(`${shortlisted} shortlisted`);
  if (hires > 0) parts.push(openings > 1 ? `${hires} of ${openings} hired` : `${hires} hired`);
  if (parts.length === 0 && inProgress > 0) {
    parts.push(`${inProgress} ${plural(inProgress, "candidate", "candidates")} in progress`);
  }

  if (parts.length === 0) {
    const fallback = (input.pipelineLine ?? "").trim();
    return {
      line: fallback || "Deep Search Radar is searching. Nothing needs you right now.",
      orb: "working",
    };
  }
  return { line: parts.slice(0, 3).join(" · "), orb: waiting > 0 ? "attention" : "working" };
}

/** Every role setup step is finished, so the steps can fold away. */
export function launchSetupComplete(stages: Pick<LaunchStage, "state">[] | null | undefined): boolean {
  return Array.isArray(stages) && stages.length > 0 && stages.every((s) => s.state === "done");
}

export type LivePrimaryAction = { label: string; search: Record<string, string> };

/**
 * The one primary button on a live role's radar card (QA 18 Dec round 2,
 * live role overview: three "Review candidates" buttons). It takes over the
 * old "Next step" row, with the same targets: reviewing candidates first,
 * then tracking an offer, then interview feedback. Null when nothing needs
 * the client. Pure, for tests.
 */
export function liveRolePrimaryAction(input: {
  waitingOnYou: number | null | undefined;
  /** summary.action_required: the next-step label, when the client has one. */
  actionRequired: string | null | undefined;
  target: { kind: string; search: Record<string, string> } | null | undefined;
  positionId: string;
}): LivePrimaryAction | null {
  const waiting = num(input.waitingOnYou);
  const t = input.target ?? null;
  if (t?.kind === "review_candidates") return { label: "Review candidates", search: { ...t.search } };
  if (!input.actionRequired) return waiting > 0 ? { label: "Review candidates", search: { position: input.positionId } } : null;
  if (t?.kind === "offer_response") return { label: "Track the offer", search: { ...t.search } };
  if (waiting > 0) return { label: "Review candidates", search: { position: input.positionId } };
  return {
    label: "Give feedback",
    search: { position: input.positionId, stage: "interview_process", view: "board" },
  };
}

/**
 * A live role with the switch on: the search panel's own next-step sentence
 * and "See candidates" button repeat what the radar card and its one button
 * already say, so they are dropped there. Other states are unchanged. Pure.
 */
export function withoutRepeatedNextStep<T extends { nextAction: string | null; seeCandidates: boolean }>(
  model: T,
  live: boolean,
): T {
  return live ? { ...model, nextAction: null, seeCandidates: false } : model;
}

/**
 * The live role's few numbers as one compact strip in the Radar card (QA 18
 * Dec round 3, items 11/13), instead of separate "In progress" and "Hired"
 * tiles. A figure the Radar line already says is not repeated. Same summary
 * numbers as before; nothing counted a new way. Pure.
 */
export function liveRoleFacts(input: {
  line: string;
  inProgress?: number | null;
  hires?: number | null;
  openings?: number | null;
}): string[] {
  const inProgress = num(input.inProgress);
  const hires = num(input.hires);
  const openings = num(input.openings);
  const line = input.line.toLowerCase();
  const out: string[] = [];
  if (inProgress > 0 && !line.includes("in progress")) out.push(`${inProgress} in progress`);
  if (!line.includes("hired") && (hires > 0 || openings > 1)) {
    out.push(openings > 1 ? `${hires} of ${openings} hired` : `${hires} hired`);
  }
  return out;
}
