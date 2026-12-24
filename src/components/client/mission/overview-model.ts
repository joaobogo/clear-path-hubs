/**
 * Round 3 · Overview (report 18 Dec, item 6). Pure helpers for the mission
 * control home, kept apart from the component so they can be tested in node.
 *
 *  - waitingStripModel: the "Waiting on you" strip. Its people are the
 *    candidates the client has not answered yet (the same rule as
 *    client/waiting-on-you.ts: delivered, published, no standing answer), best
 *    score first. Its count is the Overview's one waiting-on-you figure.
 *  - describeActivity: one specific line per recorded event ("You shortlisted
 *    Ana Sofia Pinto for Senior Full-Stack Engineer"), names read from data the
 *    page already loaded. When a name is not known the line falls back to
 *    today's generic wording rather than guessing.
 *  - initialsOf: avatar initials.
 *
 * Nothing here counts a new way or invents a number.
 */
import { formatAction } from "@/components/client/overview/utils";
import { isWaitingForDecision } from "@/lib/client/waiting-on-you";
import type { WaitingCounts } from "@/lib/kpis/waiting-on-you";

export type StripCandidate = {
  match_id: string;
  name: string;
  initials: string;
  score: number | null;
  unicorn: boolean;
  role: string | null;
};

export type WaitingStripModel = {
  people: StripCandidate[];
  /**
   * Candidates to review: the length of the "Awaiting your review" list the
   * strip's "Review N" button opens.
   */
  count: number;
  /** Candidates whose interview feedback is missing (no number on its button). */
  feedback?: number;
  /** Everything waiting on the client: count + feedback, the strip's heading. */
  total?: number;
};

type StripRow = {
  match_id: string;
  stage: string;
  delivered_at: string | null;
  client_decided: boolean;
  published?: boolean;
  score: number | null;
  unicorn?: boolean;
  position: { id: string; title: string } | null;
  candidate: { display_name: string };
};

export function initialsOf(name: string | null | undefined): string {
  const parts = String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter((p) => /[\p{L}\p{N}]/u.test(p));
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function waitingStripModel(
  rows: readonly StripRow[] | null | undefined,
  /**
   * What is waiting (src/lib/kpis/waiting-on-you.ts): org-wide, or the
   * selected role's while the Overview is filtered to one role.
   */
  waiting: WaitingCounts | null | undefined,
  opts: { positionId?: string | null; limit?: number } = {},
): WaitingStripModel {
  const waitingRows = (rows ?? []).filter(
    (r) =>
      r.published !== false &&
      (!opts.positionId || r.position?.id === opts.positionId) &&
      isWaitingForDecision({
        id: r.match_id,
        position_id: r.position?.id ?? null,
        stage: r.stage,
        delivered_at: r.delivered_at,
        client_decided: r.client_decided,
      }),
  );
  const people = [...waitingRows]
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
    .slice(0, opts.limit ?? 3)
    .map((r) => ({
      match_id: r.match_id,
      name: r.candidate.display_name,
      initials: initialsOf(r.candidate.display_name),
      score: typeof r.score === "number" ? Math.round(r.score) : null,
      unicorn: r.unicorn === true,
      role: r.position?.title ?? null,
    }));
  // "Review N" counts candidates to review only, never interview feedback
  // (live finding, 24 Dec: "Review 6" opened a list of 3). Never fewer than
  // the people listed.
  const count = Math.max(waiting?.to_review ?? 0, waitingRows.length);
  const feedback = waiting?.feedback ?? 0;
  return { people, count, feedback, total: count + feedback };
}

export type ActivityEvent = {
  id: string | number;
  action: string;
  created_at: string;
  entity_id?: string | null;
  entity_type?: string | null;
};

export type ActivityLookup = {
  /** match id → candidate name and role title */
  matches: Map<string, { name: string; role: string | null }>;
  /** position id → role title */
  roles: Map<string, string>;
};

/** Names for the activity lines, from the candidates and roles the page loaded. */
export function activityLookup(
  candidates: ReadonlyArray<{
    match_id: string;
    position: { id: string; title: string } | null;
    candidate: { display_name: string };
  }>,
  roles: ReadonlyArray<{ position_id?: string | null; title?: string | null }>,
): ActivityLookup {
  const matches = new Map<string, { name: string; role: string | null }>();
  const rolesById = new Map<string, string>();
  for (const c of candidates) {
    matches.set(c.match_id, { name: c.candidate.display_name, role: c.position?.title ?? null });
    if (c.position?.id && c.position.title) rolesById.set(c.position.id, c.position.title);
  }
  for (const r of roles) if (r?.position_id && r?.title) rolesById.set(r.position_id, r.title);
  return { matches, roles: rolesById };
}

export function describeActivity(e: ActivityEvent, lookup: ActivityLookup): string {
  const id = e.entity_id ? String(e.entity_id) : null;
  const m = id ? lookup.matches.get(id) : undefined;
  const role = id ? lookup.roles.get(id) : undefined;
  const forRole = m?.role ? ` for ${m.role}` : "";
  switch (e.action) {
    case "client.shortlist":
      if (m) return `You shortlisted ${m.name}${forRole}`;
      break;
    case "client.request_interview":
      if (m) return `You moved ${m.name} to interviews${forRole}`;
      break;
    case "client.offer":
      if (m) return `An offer was made to ${m.name}${forRole}`;
      break;
    case "client.hire":
      if (m) return `${m.name} was hired${forRole}`;
      break;
    case "client.not_moving_forward":
      if (m) return `You declined ${m.name}${forRole}`;
      break;
    case "client.submit_feedback":
      if (m) return `Interview feedback was saved for ${m.name}${forRole}`;
      break;
    case "candidate_match.stage_changed":
      if (m) return `Deep Search Radar moved ${m.name} forward${forRole}`;
      break;
    case "position.approved":
      if (role) return `${role} was approved`;
      break;
    case "position.activated":
      if (role) return `Deep Search Radar started searching for ${role}`;
      break;
    case "position.paused":
      if (role) return `${role} was paused`;
      break;
  }
  return formatAction(String(e.action));
}

/**
 * Grid columns for the Overview's role cards: one card takes the full width,
 * two share it, three or more use three columns from large screens up. A lone
 * card was squeezed to a third of the page (report 18 Dec).
 */
export function roleGridClass(count: number): string {
  if (count <= 1) return "grid gap-4 grid-cols-1";
  if (count === 2) return "grid gap-4 sm:grid-cols-2";
  return "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
}

/**
 * One review button and one review sentence per screen (review 18 Dec,
 * round 3: two "Review" buttons on Overview; a new client read the same
 * "we review every new role…" sentence three times).
 *
 *  - While the "Waiting on you" strip shows, it carries the page's one review
 *    button, so a role card's "Review candidates" becomes "Open role" (its
 *    pill still says how many are waiting).
 *  - A card sentence the briefing already says is dropped from the card.
 */
type OverviewCard = {
  positionId: string;
  sentence: string | null;
  button: { label: string; to: string; params?: Record<string, string>; search?: Record<string, unknown> };
};
export function oneReviewPerScreen<T extends OverviewCard>(
  cards: readonly T[],
  opts: { stripShown: boolean; briefingText: ReadonlyArray<string | null | undefined> },
): T[] {
  const said = new Set(opts.briefingText.filter((s): s is string => !!s).map((s) => s.trim()));
  return cards.map((c) => {
    let next = c;
    if (opts.stripShown && c.button.label === "Review candidates") {
      next = {
        ...next,
        button: { label: "Open role", to: "/client/positions/$id", params: { id: c.positionId } },
      } as T;
    }
    if (c.sentence && said.has(c.sentence.trim())) next = { ...next, sentence: null } as T;
    return next;
  });
}
