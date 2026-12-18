/**
 * Deep Search Radar briefing (build spec v3, Appendix C).
 *
 * One pure function, so every surface that shows a briefing uses the same
 * words and the rules can be tested row by row. Every input already exists:
 * loadClientOverview (whats_next, decision_queue, new_this_week, kpis),
 * listRolesNeedingDetails and listPendingPaymentRoles. Nothing is computed a
 * new way: counts are the counts those resolvers return.
 *
 * The first rule that matches wins:
 *   1 decision queue items for exactly one role  → "Your [role] shortlist is ready."
 *   2 decision queue items across several roles  → "[n] candidates are waiting for you."
 *   3 a role needs details                        → "[role] needs a few details from you."
 *   4 a role is waiting on payment (if enabled)   → "Confirm [role] to start the search."
 *   5 any whats_next role at risk                 → "[role] needs attention."
 *   6 at least one active role                    → "Your search is active on [n] roles."
 *   7 no roles                                    → "Let's start your first search."
 *
 * Not in the spec, added so rule 7 never lies: a workspace whose roles are all
 * paused or closed gets rule 8, "No search is running right now."
 *
 * Also added (QA 18 Dec, finding 1), checked after 6 and before 8, so a role
 * that is not live yet is named instead of "first search":
 *   9  a role is under review                     → "We're reviewing [role]."
 *   10 only drafts                                → "Finish [role] to start the search."
 */
import type { OrbState } from "@/components/client/mission/radar-orb";
import { REVIEW_SENTENCE } from "@/config/cta";

export type BriefingLink = {
  label: string;
  to: string;
  params?: Record<string, string>;
  search?: Record<string, unknown>;
};

export type RadarBriefing = {
  rule: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;
  headline: string;
  support?: string;
  primary: BriefingLink;
  secondary: BriefingLink;
  orb: OrbState;
};

export type BriefingRole = {
  position_id: string;
  title: string;
  at_risk?: boolean | null;
};

export type BriefingQueueRow = {
  position_id?: string | null;
  position_title?: string | null;
};

export type BriefingInput = {
  /** loadClientOverview().whats_next, in the order it returns. */
  roles: BriefingRole[];
  /** loadClientOverview().decision_queue. */
  queue: BriefingQueueRow[];
  /**
   * How many candidates are waiting, as the existing Overview counts them
   * (kpis.waiting_on_you, else kpis.awaiting_decision). Rule 2's [n].
   */
  waitingOnYou: number | null;
  /** loadClientOverview().kpis.active_positions. Rule 6's [n]. */
  activeRoles: number | null;
  /** loadClientOverview().new_this_week. */
  newThisWeek: number | null;
  /** listRolesNeedingDetails().roles */
  rolesNeedingDetails: Array<{ positionId: string; title: string; gaps?: Array<{ step?: number | string }> }>;
  /** listPendingPaymentRoles().roles, only when PAYMENTS_ENABLED */
  pendingPaymentRoles: Array<{ positionId: string; title: string }>;
  paymentsEnabled: boolean;
  /**
   * True when the workspace has any role at all, active or not (the existing
   * Overview's "hasSubmittedRole" / welcome logic). Keeps rule 7's "first
   * search" copy away from a client whose roles are paused or closed.
   */
  workspaceHasRoles: boolean;
  /**
   * loadClientOverview().roles_in_setup: drafts and roles sent for review,
   * newest first. Not live, so not in `roles`.
   */
  rolesInSetup?: Array<{ position_id: string; title: string; state: "draft" | "under_review" }>;
};

export const START_A_NEW_ROLE: BriefingLink = {
  label: "Start a new role",
  to: "/client/positions/new",
};

function plural(n: number, one: string, many: string) {
  return n === 1 ? one : many;
}

/** "Since your last visit: [n] new candidates." from new_this_week only. */
export function briefingSupport(newThisWeek: number | null | undefined): string | undefined {
  if (newThisWeek == null || !Number.isFinite(newThisWeek) || newThisWeek <= 0) return undefined;
  return `This week: ${newThisWeek} new ${plural(newThisWeek, "candidate", "candidates")}.`;
}

export function buildRadarBriefing(input: BriefingInput): RadarBriefing {
  const support = briefingSupport(input.newThisWeek);
  const secondary = START_A_NEW_ROLE;
  const withSupport = (b: Omit<RadarBriefing, "secondary">): RadarBriefing => ({
    ...b,
    ...(support ? { support } : {}),
    secondary,
  });

  // 1 and 2: candidates waiting for the client's decision.
  const queueRoles = new Set(
    input.queue.map((q) => q.position_id).filter((id): id is string => Boolean(id)),
  );
  if (input.queue.length > 0) {
    if (queueRoles.size === 1) {
      const [positionId] = [...queueRoles];
      const title =
        input.roles.find((r) => r.position_id === positionId)?.title ??
        input.queue.find((q) => q.position_id === positionId)?.position_title ??
        null;
      if (title) {
        return withSupport({
          rule: 1,
          headline: `Your ${title} shortlist is ready.`,
          primary: {
            label: "Review candidates",
            to: "/client/candidates",
            search: { position: positionId },
          },
          orb: "done",
        });
      }
    }
    const n = input.waitingOnYou != null && input.waitingOnYou > 0 ? input.waitingOnYou : input.queue.length;
    return withSupport({
      rule: 2,
      headline: `${n} ${plural(n, "candidate is", "candidates are")} waiting for you.`,
      primary: { label: "Review candidates", to: "/client/candidates" },
      orb: "done",
    });
  }

  // 3: a role's brief needs details.
  const needs = input.rolesNeedingDetails[0];
  if (needs) {
    const step = needs.gaps?.[0]?.step;
    return withSupport({
      rule: 3,
      headline: `${needs.title} needs a few details from you.`,
      primary: {
        label: "Add details",
        to: "/client/positions/$id/edit",
        params: { id: needs.positionId },
        ...(step != null ? { search: { step } } : {}),
      },
      orb: "attention",
    });
  }

  // 4: a role is waiting on payment (only while payments are switched on).
  const unpaid = input.paymentsEnabled ? input.pendingPaymentRoles[0] : undefined;
  if (unpaid) {
    return withSupport({
      rule: 4,
      headline: `Confirm ${unpaid.title} to start the search.`,
      // The same action the PaymentGateBanner offers.
      primary: { label: "Confirm role", to: "/checkout", search: { position: unpaid.positionId } },
      orb: "attention",
    });
  }

  // 5: a role at risk.
  const risky = input.roles.find((r) => r.at_risk);
  if (risky) {
    return withSupport({
      rule: 5,
      headline: `${risky.title} needs attention.`,
      primary: { label: "Open role", to: "/client/positions/$id", params: { id: risky.position_id } },
      orb: "attention",
    });
  }

  // 6: searches running.
  if (input.roles.length > 0) {
    const n = input.activeRoles != null && input.activeRoles > 0 ? input.activeRoles : input.roles.length;
    const first = input.roles[0];
    return withSupport({
      rule: 6,
      headline: `Your search is active on ${n} ${plural(n, "role", "roles")}.`,
      primary: { label: `Open ${first.title}`, to: "/client/positions/$id", params: { id: first.position_id } },
      orb: "working",
    });
  }

  // 9: a role was sent and we are reviewing it.
  const inSetup = input.rolesInSetup ?? [];
  const reviewing = inSetup.filter((r) => r.state === "under_review");
  if (reviewing.length > 0) {
    const first = reviewing[0];
    return {
      rule: 9,
      headline:
        reviewing.length === 1
          ? `We're reviewing ${first.title}.`
          : `We're reviewing ${reviewing.length} of your roles.`,
      support: REVIEW_SENTENCE,
      primary: { label: `Open ${first.title}`, to: "/client/positions/$id", params: { id: first.position_id } },
      secondary,
      orb: "working",
    };
  }

  // 10: only drafts: the brief has not been sent yet.
  const draft = inSetup.find((r) => r.state === "draft");
  if (draft) {
    return {
      rule: 10,
      headline: `Finish ${draft.title} to start the search.`,
      primary: { label: "Finish role", to: "/client/positions/$id/edit", params: { id: draft.position_id } },
      secondary,
      orb: "idle",
    };
  }

  // 8: roles exist, none is running (paused or closed). Not "first search".
  if (input.workspaceHasRoles) {
    return {
      rule: 8,
      headline: "No search is running right now.",
      primary: { label: "See all roles", to: "/client/positions" },
      secondary,
      orb: "idle",
    };
  }

  // 7: nothing yet.
  return {
    rule: 7,
    headline: "Let's start your first search.",
    primary: START_A_NEW_ROLE,
    secondary,
    orb: "idle",
  };
}

/**
 * The word after "DEEP SEARCH RADAR ·" on the briefing (round 3, report 18
 * Dec). "LIVE" only while a search is actually running: a new client with no
 * role read "LIVE" over "Let's start your first search".
 */
export function briefingStatusWord(rule: RadarBriefing["rule"], live: boolean): string {
  if (live) return "LIVE";
  switch (rule) {
    case 9:
      return "IN REVIEW";
    case 10:
      return "DRAFT";
    default:
      return "READY";
  }
}
