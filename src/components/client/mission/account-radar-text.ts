/**
 * The one Deep Search Radar line on the account pages (review 3, wave 2).
 * Pure functions over data each page already reads, so the sentence can never
 * claim something the page below it does not show.
 */
import { ONBOARDING_STEPS, type OnboardingStepId } from "@/lib/onboarding/onboarding-steps";
import type { DeliveryMode, PreferenceKey, PreferenceRow } from "@/lib/client-notification-prefs";
import { roleTabForRow } from "@/lib/client-role-status-tabs";
import { selectClientRoles } from "@/lib/client/role-counts";

const lowerFirst = (s: string) => (s ? s[0]!.toLowerCase() + s.slice(1) : s);

/** "3 of 10 set up · next: define the first role". */
export function setupRadarText(input: {
  complete: readonly OnboardingStepId[];
  live: boolean;
}): string {
  const total = ONBOARDING_STEPS.length;
  const done = ONBOARDING_STEPS.filter((s) => input.complete.includes(s.id)).length;
  const next = ONBOARDING_STEPS.find((s) => !input.complete.includes(s.id));
  if (input.live) {
    return next
      ? `${done} of ${total} set up · your workspace is live, the rest is optional`
      : `${done} of ${total} set up · your workspace is live`;
  }
  if (!next) return `${done} of ${total} set up · everything is in place`;
  return `${done} of ${total} set up · next: ${lowerFirst(next.title)}`;
}

export type PlanRadarInput = {
  subscription: { label: string } | null;
  allowance: {
    label: string;
    rolesTotal: number | null;
    rolesRemaining: number | null;
    source: "package" | "subscription";
  } | null;
  plan: { label: string | null } | null;
};

/**
 * "You're on Growth. You pay per role when it goes live." Reads the same three
 * records, in the same order, as the plan panel's "Current plan" and "Roles
 * left to open" cells, so the line and the panel always agree.
 */
export function planRadarText(input: PlanRadarInput): string {
  const { subscription: sub, allowance, plan } = input;
  const name =
    sub?.label ?? (allowance?.source === "package" ? allowance.label : (plan?.label ?? null));
  const first = name
    ? `You're on ${name}.`
    : "No plan on record yet. Your team will confirm your commercial setup.";
  const second = !allowance
    ? "You pay per role when it goes live."
    : allowance.rolesRemaining === null
      ? "Your plan has no limit on roles."
      : `${allowance.rolesRemaining} of ${allowance.rolesTotal} roles left to open.`;
  return `${first} ${second}`;
}

const WHEN: Record<Exclude<PreferenceKey, "pref_weekly_summary">, { when: string; noun: string }> = {
  pref_shortlist_delivered: { when: "a new shortlist arrives", noun: "new shortlists" },
  pref_decision_overdue: { when: "a decision is overdue", noun: "overdue decisions" },
  pref_offer_response: { when: "a candidate answers an offer", noun: "offer responses" },
  pref_information_needed: { when: "we need an answer from your team", noun: "requests for information" },
};
const EVENT_ORDER = Object.keys(WHEN) as Array<keyof typeof WHEN>;

function list(items: string[], joiner = "or"): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} ${joiner} ${items[items.length - 1]}`;
}

/**
 * "You'll hear from Deep Search Radar by email when a new shortlist arrives or
 * a decision is overdue. Offer responses come in the daily digest."
 */
export function notificationsRadarText(row: PreferenceRow): string {
  const is = (k: PreferenceKey, m: DeliveryMode) => row[k] === m;
  const now = EVENT_ORDER.filter((k) => is(k, "immediate")).map((k) => WHEN[k].when);
  const digest = EVENT_ORDER.filter((k) => is(k, "daily")).map((k) => WHEN[k].noun);
  const weekly = is("pref_weekly_summary", "immediate");
  const parts: string[] = [];
  if (now.length > 0) {
    parts.push(`You'll hear from Deep Search Radar by email when ${list(now)}.`);
    if (digest.length > 0) {
      const d = list(digest, "and");
      parts.push(`${d[0]!.toUpperCase()}${d.slice(1)} come in the daily digest.`);
    }
  } else if (digest.length > 0) {
    parts.push(`You'll hear from Deep Search Radar by email once a day, in the daily digest.`);
  } else {
    parts.push("Deep Search Radar won't email you about these updates.");
  }
  if (weekly) parts.push("Plus a weekly summary every Monday.");
  return parts.join(" ");
}

/**
 * "1 role live, 1 under review" on Account > Workspace (report 18 Dec, rollout
 * Week 3). Counted from the roles list the Workspace tab already loads (the
 * same rows and the same tab rule as the Roles page), so no extra query.
 */
export function workspaceRadarText(
  rows: ReadonlyArray<{ status?: unknown; is_test_record?: unknown; title?: unknown }>,
): string {
  const roles = selectClientRoles(rows);
  let live = 0;
  let review = 0;
  for (const r of roles) {
    const tab = roleTabForRow(r);
    if (tab === "active") live += 1;
    else if (tab === "review") review += 1;
  }
  if (live === 0 && review === 0) {
    return "No roles live yet. Add a role and Deep Search Radar starts searching.";
  }
  const liveText = `${live} ${live === 1 ? "role" : "roles"} live`;
  if (review === 0) return liveText;
  return `${liveText}, ${review} under review`;
}

/**
 * "3 of 5 seats in use · 1 invitation pending" on Account > Team (round 3:
 * every Account tab gets its own Radar line). Reads the one seat reader the
 * Team tab's own meter reads, so the line and the meter cannot disagree.
 */
export function teamRadarText(seats: {
  seatsUsed: number;
  seatLimit: number;
  seatsLeft: number;
  pendingInvites: number;
}): string {
  const used = `${seats.seatsUsed} of ${seats.seatLimit} ${seats.seatLimit === 1 ? "seat" : "seats"} in use`;
  const pending =
    seats.pendingInvites > 0
      ? ` · ${seats.pendingInvites} ${seats.pendingInvites === 1 ? "invitation" : "invitations"} pending`
      : "";
  const left =
    seats.seatsLeft <= 0
      ? " · every seat is taken"
      : ` · ${seats.seatsLeft} free to invite your team`;
  return `${used}${pending}${left}`;
}
