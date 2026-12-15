import { excludeTestRecords } from "@/lib/client/test-record-filter";
import { isOverdue, sortOpenItems, dedupeOpenItems, type OpenItem } from "@/lib/client/open-items";
import { assertWorkspaceAccess } from "@/lib/authz/workspace-access";
import { loadKpiRows, isAwaitingClientDecision, type KpiRow } from "@/lib/client-kpi.server";
import { buildOfferRow } from "@/lib/client-offer-holder";
import { stageEnteredAt } from "@/lib/offer-stall";

import { roleGaps } from "@/lib/position-readiness";

export type BlockedRole = {
  position_id: string;
  title: string;
  reason: string;
  href: string;
};

export type OpenItemsResponse = {
  items: OpenItem[];
  blockedRoles: BlockedRole[];
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

const FEEDBACK_WINDOW_MS = 2 * 86_400_000;

export type LoadClientOpenItemsOptions = {
  /**
   * KPI rows the caller has already started loading for the same org. The
   * Overview passes its own read so the rows are fetched once, not twice.
   */
  kpiRows?: Promise<KpiRow[]> | KpiRow[];
  /** The caller has already checked workspace access for this user and org. */
  accessChecked?: boolean;
};

export async function loadClientOpenItems(
  supabase: AnyRow,
  userId: string,
  orgId: string,
  options: LoadClientOpenItemsOptions = {},
): Promise<OpenItemsResponse> {
  if (!options.accessChecked) await assertWorkspaceAccess(supabase, userId, orgId);

  // Every read in this first round depends only on the org, so they go out
  // together; the dependent reads (scorecards, offers, names) follow in one
  // second round. This used to be a serial chain of about a dozen awaits and
  // set the Overview's load time.
  const [kpiRows, requestsRes, interviewsRes, positionsRes] = await Promise.all([
    options.kpiRows ?? loadKpiRows(supabase, orgId),
    supabase
      .from("position_info_requests")
      .select("id, position_id, question, brief_field, created_at")
      .eq("organization_id", orgId)
      .eq("status", "open")
      .order("created_at", { ascending: true })
      .limit(50),
    supabase
      .from("interviews")
      .select("id, candidate_match_id, position_id, completed_at, status")
      .eq("organization_id", orgId)
      .eq("status", "completed")
      .not("completed_at", "is", null)
      .order("completed_at", { ascending: true })
      .limit(100),
    excludeTestRecords(
      supabase
        .from("positions")
        .select(
          "id, title, status, description, location, work_model, employment_type, seniority, requirements, compensation, intake_context",
        )
        .eq("organization_id", orgId)
        .in("status", ["active", "approved", "needs_clarification"]),
    ),
  ]);
  const requests = (requestsRes.data as AnyRow[]) ?? [];
  const interviews = (interviewsRes.data as AnyRow[]) ?? [];
  const positions = (positionsRes as AnyRow).data as AnyRow[] | null;

  const interviewIds = interviews.map((interview) => interview.id as string);
  const offerMatchIds = kpiRows.filter((row) => row.stage === "offer").map((row) => row.id);
  // Candidate names for the rows that act on one person, so interview and offer
  // rows read like the feedback rows ("… for Carla Nunes").
  const namedMatchIds = [...offerMatchIds].filter(Boolean);
  const empty = Promise.resolve({ data: [] as AnyRow[] });

  const [cardsRes, offerRowsRes, matchRowsRes] = await Promise.all([
    interviewIds.length > 0
      ? supabase
          .from("interview_scorecards")
          .select("interview_id")
          .in("interview_id", interviewIds)
      : empty,
    offerMatchIds.length > 0
      ? supabase
          .from("hire_records")
          .select(
            "candidate_match_id, expected_response_date, status, drafted_at, sent_at, negotiating_at, accepted_at, declined_at, hired_at, closed_at, last_nudged_at",
          )
          .eq("organization_id", orgId)
          .in("candidate_match_id", offerMatchIds)
      : empty,
    namedMatchIds.length > 0
      ? supabase
          .from("candidate_matches")
          .select("id, candidate_profiles(full_name)")
          .eq("organization_id", orgId)
          .in("id", Array.from(new Set(namedMatchIds)))
      : empty,
  ]);

  const scored = new Set<string>();
  for (const card of (cardsRes.data as AnyRow[]) ?? []) scored.add(card.interview_id as string);

  const offerMap = new Map<
    string,
    { due: string | null; holder: string; movedAt: string | null }
  >();
  for (const offer of (offerRowsRes.data as AnyRow[]) ?? []) {
    const built = buildOfferRow(offer as never);
    // The queue ages the offer from the same movement mark the Offers page
    // reads (stage entry, or the last nudge if that is more recent), so both
    // surfaces quote the same number of days.
    const entered = stageEnteredAt(offer as never);
    const marks = [entered, offer.last_nudged_at as string | null]
      .filter((t): t is string => Boolean(t) && !Number.isNaN(Date.parse(t as string)))
      .sort();
    offerMap.set(offer.candidate_match_id as string, {
      due: (offer.expected_response_date as string | null) ?? null,
      holder: built.holder_label,
      movedAt: marks.length > 0 ? marks[marks.length - 1] : null,
    });
  }

  const matchNames = new Map<string, string>();
  for (const row of (matchRowsRes.data as AnyRow[]) ?? []) {
    const profile = Array.isArray(row.candidate_profiles)
      ? row.candidate_profiles[0]
      : row.candidate_profiles;
    const name = String(profile?.full_name ?? "").trim();
    if (name) matchNames.set(row.id as string, name);
  }

  const titles = new Map<string, string>();
  const blockedRoles: BlockedRole[] = [];
  for (const position of (positions as AnyRow[]) ?? []) {
    titles.set(position.id, position.title);
    const compensation = (position.compensation ?? {}) as AnyRow;
    const intake = (position.intake_context ?? {}) as AnyRow;
    const gaps = roleGaps({
      title: position.title,
      description: position.description,
      location: position.location,
      work_model: position.work_model,
      employment_type: position.employment_type,
      seniority: position.seniority,
      must_have_skills: Array.isArray(position.requirements) ? position.requirements : [],
      experience: typeof intake.experience === "string" ? intake.experience : "",
      responsibilities: typeof intake.responsibilities === "string" ? intake.responsibilities : "",
      budget_min: compensation.budget_min ?? null,
      budget_max: compensation.budget_max ?? null,
      currency: compensation.currency ?? null,
    });
    if (position.status === "needs_clarification" || gaps.length > 0) {
      blockedRoles.push({
        position_id: position.id,
        title: position.title,
        reason: position.status === "needs_clarification" ? "Needs clarification" : "Needs intake",
        href: `/client/positions/${position.id}`,
      });
    }
  }

  const roleLine = (positionId: string | null) =>
    positionId ? (titles.get(positionId) ?? "Your role") : null;
  const now = Date.now();
  const items: OpenItem[] = [];

  for (const request of requests) {
    items.push({
      kind: "info_request",
      id: request.id,
      label: request.question as string,
      context: roleLine(request.position_id),
      position_id: request.position_id ?? null,
      href: request.position_id
        ? `/client/positions/${request.position_id}#information-needed`
        : "/client",
      due_at: null,
      overdue: false,
      waiting_since: request.created_at,
    });
  }

  for (const row of kpiRows) {
    if (!isAwaitingClientDecision(row)) continue;
    items.push({
      kind: "pending_decision",
      id: row.id,
      subject_id: row.id,
      // Named, scored rows: five identical "A candidate is waiting…" lines
      // told the client nothing but the wait times (audit #3, finding 17).
      label: row.candidate_name
        ? `${row.candidate_name}${row.approved_score != null ? ` (${Math.round(row.approved_score)})` : ""} is waiting on your decision`
        : "A candidate is waiting on your decision",
      context: roleLine(row.position_id),
      position_id: row.position_id ?? null,
      href: `/client/candidates/${row.id}`,
      due_at: row.client_decision_due_at,
      overdue: isOverdue(row.client_decision_due_at, now),
      waiting_since: row.delivered_at ?? row.stage_entered_at,
    });
  }

  for (const interview of interviews) {
    if (scored.has(interview.id)) continue;
    const completed = interview.completed_at as string | null;
    const due = completed
      ? new Date(new Date(completed).getTime() + FEEDBACK_WINDOW_MS).toISOString()
      : null;
    items.push({
      kind: "missing_feedback",
      id: interview.id,
      subject_id: interview.candidate_match_id,
      label: "Give interview feedback",
      context: roleLine(interview.position_id),
      position_id: interview.position_id ?? null,
      href: `/client/candidates/${interview.candidate_match_id}`,
      due_at: due,
      overdue: isOverdue(due, now),
      waiting_since: completed,
    });
  }

  for (const row of kpiRows) {
    if (row.stage !== "offer") continue;
    const offer = offerMap.get(row.id);
    const due = offer?.due ?? row.client_decision_due_at;
    const name = matchNames.get(row.id);
    const holder = offer ? `waiting on ${offer.holder}` : "awaiting response";
    items.push({
      kind: "offer",
      id: row.id,
      subject_id: row.id,
      label: name ? `Offer for ${name} — ${holder}` : `Offer — ${holder}`,
      context: roleLine(row.position_id),
      position_id: row.position_id ?? null,
      href: `/client/candidates/${row.id}`,
      due_at: due,
      overdue: isOverdue(due, now),
      waiting_since: offer?.movedAt ?? row.stage_entered_at,
    });
  }

  return { items: sortOpenItems(dedupeOpenItems(items)), blockedRoles };
}
