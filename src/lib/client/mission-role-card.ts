/**
 * What one role card on the mission control home shows (build spec v3,
 * section 5, "Data"). Pure, so the rules can be tested per state.
 *
 * Every value is read straight from an existing resolver:
 *  - loadClientOverview().whats_next[i]  (title, waiting_on_you, at_risk,
 *    client_status, stage_index/stage_count from computeRoleProgress,
 *    stage_caption/stage_hint, promised_shortlist_by)
 *  - getOutreachSpine().roles[j] for the same position (people_replied,
 *    people_contacted), only when it has loaded.
 * Nothing is counted a new way; a missing value hides the element.
 */
// Same threshold as UnicornMarker (score-counts isUnicornScore).
import { UNICORN_SCORE } from "@/lib/scoring/bands";
import { formatShortDayMonth, formatWeekday, getWorkspaceTimezone } from "@/lib/format/datetime";
import { REVIEW_SENTENCE } from "@/config/cta";
import type { SetupRole } from "@/lib/client/roles-in-setup";

export type CardRole = {
  position_id: string;
  title: string;
  waiting_on_you?: number | null;
  /** Parts of waiting_on_you (src/lib/kpis/waiting-on-you.ts). */
  waiting_to_review?: number | null;
  waiting_feedback?: number | null;
  at_risk?: boolean | null;
  risk_reason?: string | null;
  client_status?: { key?: string; label: string } | null;
  stage_index?: number | null;
  stage_count?: number | null;
  stage_inactive?: boolean | null;
  stage_caption?: string | null;
  stage_hint?: string | null;
  promised_shortlist_by?: string | null;
};

export type CardOutreach = {
  position_id: string;
  people_contacted: number;
  people_replied: number;
};

export type RoleCardModel = {
  positionId: string;
  title: string;
  pill: { tone: "green" | "amber" | "neutral"; text: string } | null;
  stage: { index: number; count: number; inactive: boolean; tone: "green" | "cyan" | "amber" } | null;
  big: { value: number; label: string } | null;
  sentence: string | null;
  button: {
    label: "Review candidates" | "Open role" | "Finish role";
    to: string;
    params?: Record<string, string>;
    search?: Record<string, unknown>;
  };
  emphasis: "needs-you" | "attention" | "default";
  /** Best published score among candidates still in play (bestScoreByRole). */
  topFit: { score: number; unicorn: boolean } | null;
};

const n = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function roleCardModel(
  role: CardRole,
  outreach?: CardOutreach | null,
  best?: { score: number } | null,
): RoleCardModel {
  const waiting = n(role.waiting_on_you);
  // "ready for your review" and "Review candidates" are the to-review part
  // only; the pill's "waiting on you" is the total. Without the breakdown
  // (older payload) the total is all there is to go on.
  const hasParts = role.waiting_to_review != null || role.waiting_feedback != null;
  const toReview = hasParts ? n(role.waiting_to_review) : waiting;
  const atRisk = !!role.at_risk;

  const pill: RoleCardModel["pill"] =
    waiting > 0
      ? { tone: "green", text: `${waiting} waiting on you` }
      : atRisk
        ? { tone: "amber", text: "Needs attention" }
        : role.client_status?.label
          ? { tone: "neutral", text: role.client_status.label }
          : null;

  const stage: RoleCardModel["stage"] =
    typeof role.stage_index === "number" && typeof role.stage_count === "number" && role.stage_count > 0
      ? {
          index: role.stage_index,
          count: role.stage_count,
          inactive: !!role.stage_inactive,
          // One status palette (round 3, item 14): progress is blue on every
          // surface, Roles rows included; "waiting on you" lives in the pill.
          tone: atRisk ? "amber" : "cyan",
        }
      : null;

  let big: RoleCardModel["big"] = null;
  if (toReview > 0) {
    big = { value: toReview, label: toReview === 1 ? "candidate ready for your review" : "candidates ready for your review" };
  } else if (waiting > 0) {
    big = { value: waiting, label: waiting === 1 ? "candidate needs your feedback" : "candidates need your feedback" };
  } else if (outreach && outreach.position_id === role.position_id) {
    if (outreach.people_replied > 0) {
      big = {
        value: outreach.people_replied,
        label: `${outreach.people_replied === 1 ? "reply" : "replies"} from ${outreach.people_contacted} ${
          outreach.people_contacted === 1 ? "person" : "people"
        } contacted`,
      };
    } else if (outreach.people_contacted > 0) {
      big = {
        value: outreach.people_contacted,
        label: outreach.people_contacted === 1 ? "person contacted" : "people contacted",
      };
    }
  }

  const base = (role.stage_caption || role.stage_hint || "").trim();
  // "Mon 21 Dec" in the workspace's time zone (spec 4.6).
  const zone = getWorkspaceTimezone();
  // A promise is only worth repeating while it is still ahead: a date in the
  // past next to a delivered shortlist read as a broken promise (QA 17 Dec).
  const promiseAhead =
    !!role.promised_shortlist_by && new Date(role.promised_shortlist_by).getTime() >= Date.now() && waiting === 0;
  const promised = promiseAhead && role.promised_shortlist_by
    ? `${formatWeekday(role.promised_shortlist_by, "", zone)} ${formatShortDayMonth(role.promised_shortlist_by, "", zone)}`.trim()
    : "";
  const parts = [base ? base.replace(/[.\s]+$/, "") + "." : "", promised ? `Shortlist promised by ${promised}.` : ""].filter(Boolean);
  const sentence = parts.length ? parts.join(" ") : null;

  const button: RoleCardModel["button"] =
    toReview > 0
      ? hasParts
        ? // Opens exactly the list the big number counts.
          { label: "Review candidates", to: "/client/candidates", search: { position: role.position_id, review: "awaiting" } }
        : { label: "Review candidates", to: "/client/candidates", search: { position: role.position_id } }
      : { label: "Open role", to: "/client/positions/$id", params: { id: role.position_id } };

  return {
    positionId: role.position_id,
    title: role.title,
    pill,
    stage,
    big,
    sentence,
    button,
    emphasis: waiting > 0 ? "needs-you" : atRisk ? "attention" : "default",
    // Decision 10A: "Top fit 96" from bestScoreByRole, unicorn at 95 or more.
    topFit:
      best && typeof best.score === "number" && Number.isFinite(best.score)
        ? // The badge follows the number shown, so "Top fit 95" always has it.
          { score: Math.round(best.score), unicorn: Math.round(best.score) >= UNICORN_SCORE }
        : null,
  };
}

/**
 * A role that is not live yet (roles-in-setup): a draft, or a brief we are
 * reviewing. No stage bar, no numbers: nothing has started, so nothing is
 * claimed. Under review says when the agents start (REVIEW_SENTENCE); a
 * draft says what is left to do and opens the editor.
 */
export function setupRoleCardModel(role: SetupRole): RoleCardModel {
  const draft = role.state === "draft";
  return {
    positionId: role.position_id,
    title: role.title,
    pill: { tone: "neutral", text: role.client_status?.label || (draft ? "Draft" : "Under review") },
    stage: null,
    big: null,
    sentence: draft ? "Finish the brief and send it. We review it, then the agents start." : REVIEW_SENTENCE,
    button: draft
      ? { label: "Finish role", to: "/client/positions/$id/edit", params: { id: role.position_id } }
      : { label: "Open role", to: "/client/positions/$id", params: { id: role.position_id } },
    emphasis: "default",
    topFit: null,
  };
}

/**
 * "6 of 9 roles shown" style summary for the section header. Roles that are
 * not live yet are named apart ("1 under review", "1 draft"), so a role we are
 * still reviewing is never counted as an open role.
 */
export function rolesSummary(
  shown: number,
  total: number | null | undefined,
  setup: { underReview?: number; drafts?: number } = {},
): string {
  const review = setup.underReview ?? 0;
  const drafts = setup.drafts ?? 0;
  const extra = [
    review > 0 ? `${review} under review` : "",
    drafts > 0 ? `${drafts} ${drafts === 1 ? "draft" : "drafts"}` : "",
  ].filter(Boolean);
  const live =
    total != null && total > shown
      ? `${shown} of ${total} open roles`
      : `${shown} open ${shown === 1 ? "role" : "roles"}`;
  if (extra.length === 0) return live;
  return [...(shown > 0 || (total ?? 0) > 0 ? [live] : []), ...extra].join(" · ");
}
