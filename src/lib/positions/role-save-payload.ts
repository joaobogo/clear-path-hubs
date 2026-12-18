/**
 * The role editor's save payload, built from its form. Moved out of the role
 * editor unchanged so the editor's Save and the in-place edits on the role
 * brief send exactly the same thing to savePositionEdit (one save path, no
 * second endpoint). Pure.
 */
import type { PositionEditInitial } from "@/lib/positions/role-form";

export type RoleSaveFormState = Omit<PositionEditInitial, "organization_id" | "organization_name" | "status">;

function unique(arr: string[]) {
  const map = new Map<string, string>();
  for (const s of arr) {
    const t = s.trim();
    if (!t) continue;
    const k = t.toLowerCase();
    if (!map.has(k)) map.set(k, t);
  }
  return Array.from(map.values());
}

/** The form as the save handler takes it. initialLocation: the location as loaded. */
export function buildRoleSavePayload(
  state: RoleSaveFormState,
  initialLocation: string | null | undefined,
): Record<string, unknown> {
  return {
    id: state.id,
    title: state.title.trim(),
    department: state.department.trim(),
    location: state.location.trim(),
    // Tells the server the client answered the location here, so it is
    // written as typed rather than kept from the structured rows.
    location_changed: state.location.trim() !== (initialLocation ?? "").trim(),
    work_model: state.work_model,
    employment_type: state.employment_type,
    seniority: state.seniority.trim(),
    headcount: typeof state.headcount === "number" ? state.headcount : null,
    description: state.description.trim(),
    open_worldwide: state.open_worldwide,
    target_countries: unique(state.target_countries),
    states_regions: unique(state.states_regions),
    metro_areas: unique(state.metro_areas),
    search_radius: state.search_radius.trim(),
    hiring_urgency: state.hiring_urgency.trim(),
    target_start_date: state.target_start_date.trim(),
    time_to_hire: state.time_to_hire.trim(),
    must_have_skills: unique(state.must_have_skills),
    nice_to_have_skills: unique(state.nice_to_have_skills),
    certifications_list: unique(state.certifications_list),
    tools_platforms: unique(state.tools_platforms),
    experience: state.experience.trim(),
    education: state.education.trim(),
    timezone_requirements: state.timezone_requirements.trim(),
    responsibilities: state.responsibilities,
    additional_requirements: state.additional_requirements,
    currency: state.currency.trim() || "USD",
    budget_period: (state.budget_period || "year") as "year" | "month" | "hour",
    budget_min: state.budget_min.trim(),
    budget_max: state.budget_max.trim(),
    compensation: state.compensation.trim(),
    target_titles: unique(state.target_titles),
    title_match_timing: state.title_match_timing,
    target_company_types: unique(state.target_company_types),
    include_keywords: unique(state.include_keywords),
    exclude_keywords: unique(state.exclude_keywords),
    disqualifier_tags: unique(state.disqualifier_tags),
    interview_process: state.interview_process,
    additional_context: state.additional_context,
    company_intro: state.company_intro,
    benefits: state.benefits,
    languages: state.languages,
    travel: state.travel,
    work_authorization_note: state.work_authorization_note,
    accessibility_note: state.accessibility_note,
    eeo_statement: state.eeo_statement,
    brand_tone: state.brand_tone,
    application_deadline: state.application_deadline,
    confidentiality: (state.confidentiality || "public") as "public" | "confidential",
    screening_questions: state.screening_questions.filter(
      (q) => q.question.trim().length >= 3,
    ),
    // The intake's own answers, saved back where the intake keeps them.
    remote_timezones: state.work_model === "remote" && !state.remote_anywhere_in_country ? state.remote_timezones : [],
    remote_anywhere_in_country: state.work_model === "remote" && state.remote_anywhere_in_country,
    onsite_days: state.work_model === "hybrid" ? state.onsite_days : "",
    sponsorship_available: state.sponsorship_available,
    work_authorization_rule: state.work_authorization_rule,
    work_authorization_rule_note: state.work_authorization_rule_note,
    compensation_undecided: state.compensation_undecided,
    compensation_flexible: state.compensation_flexible,
    bonus_structure: state.bonus_structure,
    equity: state.equity,
    trainable_skills: unique(state.trainable_skills),
    interview_stages: state.interview_stages.filter((st) => st.name.trim().length > 0),
    decision_maker: state.decision_maker.trim(),
    decision_maker_email: state.decision_maker_email.trim(),
  };
}
