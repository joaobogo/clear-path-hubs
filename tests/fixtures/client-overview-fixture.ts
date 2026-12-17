/**
 * A fixture workspace for the client home tests (spec Appendix E): two live
 * roles, one with candidates waiting on the client, one at risk, plus
 * outreach for the at-risk role. Shapes follow loadClientOverview,
 * getOutreachSpine, getClientContext and the two banner lists.
 */
export const ORG = "0c86fa1b-94ee-46b8-9a11-a42cee39bfed";
export const ROLE_A = "11111111-1111-4111-8111-111111111111";
export const ROLE_B = "22222222-2222-4222-8222-222222222222";
export const ROLE_C = "33333333-3333-4333-8333-333333333333";

const at = (d: string) => `${d}T10:00:00.000Z`;

export const context = {
  active: { organization_id: ORG, role: "client_admin", organization: { id: ORG, name: "Northwind Talent" } },
  memberships: [{ organization_id: ORG, role: "client_admin", organization: { id: ORG, name: "Northwind Talent" } }],
  profile: { timezone: "Europe/London", client_onboarding_dismissed_at: at("2026-12-01") },
};

export const overview = {
  kpis: {
    active_positions: 3,
    awaiting_decision: 4,
    waiting_on_you: 4,
    hires_ytd: 2,
    delivered: 9,
    in_review_by_taasflow: 1,
  },
  hiring_health: null,
  org: { id: ORG, name: "Northwind Talent" },
  active_positions: 3,
  activity_summary: null,
  blocked_summary: null,
  new_this_week: 5,
  whats_next: [
    {
      position_id: ROLE_A,
      title: "Operations Manager",
      status: "active",
      next: "Review new candidates",
      delivered_pending: 4,
      waiting_on_you: 4,
      stage_label: "Shortlist",
      stage_index: 3,
      stage_count: 5,
      stage_inactive: false,
      stage_hint: "Shortlisted candidates are with you",
      stage_entered_at: at("2026-12-10"),
      days_in_stage: 7,
      stage_caption: "Shortlist since 10 Dec",
      client_status: { key: "reviewing", label: "Reviewing candidates" },
      last_movement_at: at("2026-12-16"),
      promised_shortlist_by: at("2026-12-21"),
      shortlist_delivered_at: at("2026-12-10"),
      shortlist_on_launch: false,
      at_risk: false,
      risk_reason: null,
      risk_cause: null,
    },
    {
      position_id: ROLE_B,
      title: "Account Executive",
      status: "active",
      next: "Awaiting first candidates",
      delivered_pending: 0,
      waiting_on_you: 0,
      stage_label: "Sourcing",
      stage_index: 1,
      stage_count: 5,
      stage_inactive: false,
      stage_hint: "We're reaching out to candidates",
      stage_entered_at: at("2026-12-01"),
      days_in_stage: 16,
      stage_caption: "Sourcing since 1 Dec",
      client_status: { key: "searching", label: "Searching" },
      last_movement_at: at("2026-12-02"),
      promised_shortlist_by: at("2026-12-15"),
      shortlist_delivered_at: null,
      shortlist_on_launch: false,
      at_risk: true,
      risk_reason: "The first shortlist is past the date we promised.",
      risk_cause: "missed_promise",
    },
    {
      position_id: ROLE_C,
      title: "Finance Lead",
      status: "active",
      next: "Awaiting first candidates",
      delivered_pending: 0,
      waiting_on_you: 0,
      stage_label: "Briefed",
      stage_index: 0,
      stage_count: 5,
      stage_inactive: false,
      stage_hint: "Role details confirmed with your team",
      stage_entered_at: at("2026-12-15"),
      days_in_stage: 2,
      stage_caption: "",
      client_status: { key: "preparing", label: "Preparing" },
      last_movement_at: at("2026-12-15"),
      promised_shortlist_by: null,
      shortlist_delivered_at: null,
      shortlist_on_launch: false,
      at_risk: false,
      risk_reason: null,
      risk_cause: null,
    },
  ],
  decision_queue: [
    { id: "q1", kind: "pending_decision", position_id: ROLE_A, position_title: "Operations Manager", label: "Ana Silva", overdue: false },
    { id: "q2", kind: "pending_decision", position_id: ROLE_A, position_title: "Operations Manager", label: "Ben Ode", overdue: true },
  ],
  decision_queue_meta: { total: 4, shown: 2 },
  next_milestones: [],
  next_milestones_failed: false,
  latest_candidates: [],
  recent_messages: [],
  recent_activity: [
    { id: "e1", action: "client.shortlist", created_at: at("2026-12-16") },
    { id: "e2", action: "candidate_match.stage_changed", created_at: at("2026-12-15") },
    { id: "e3", action: "position.activated", created_at: at("2026-12-14") },
    { id: "e4", action: "client.not_moving_forward", created_at: at("2026-12-13") },
    { id: "e5", action: "position.approved", created_at: at("2026-12-12") },
    { id: "e6", action: "client.offer", created_at: at("2026-12-11") },
  ],
  week_activity: { window_start: at("2026-12-11"), window_end: at("2026-12-17"), interviews_held: 1, decisions_made: 2 },
  last_updated: at("2026-12-16"),
};

export const outreachSpine = {
  organization_id: ORG,
  can_manage: true,
  rules: [],
  standing_rules: [],
  blocked_by_reason: [],
  has_any_outreach: true,
  roles: [
    {
      position_id: ROLE_B,
      position_title: "Account Executive",
      campaign_id: null,
      campaign_status: null,
      channels: ["email"],
      people_contacted: 40,
      people_replied: 6,
      replies: { interested: 3, not_interested: 2, future: 1, referral: 0, unsubscribe: 0, other: 0 },
      became_shortlisted: 0,
      became_hired: 0,
      reply_rate: 15,
      contact_to_shortlist_rate: 0,
      contact_to_hire_rate: 0,
      first_touch_at: at("2026-12-02"),
      last_activity_at: at("2026-12-16"),
      per_channel: [],
    },
  ],
};

export const rolesNeedingDetails = { roles: [] as Array<{ positionId: string; title: string; status: string; gaps: Array<{ step: number }> }> };
export const pendingPaymentRoles = { roles: [] as Array<{ positionId: string; title: string; paymentStatus: string }> };
export const candidates: unknown[] = [];
