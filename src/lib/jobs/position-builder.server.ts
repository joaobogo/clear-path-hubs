import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { canonicalLocation } from "@/lib/jobs/location-format";
import { buildPublicJobFacts, resolveCompensation, resolvePublicSalary } from "@/lib/jobs/public-facts";
import { applyEffortDefault, resolveApplyEffort } from "@/lib/jobs/apply-effort";
import { STRUCTURED_CONSENT_TEXT } from "@/lib/screening/structured";
import { travelText } from "@/lib/requisition-schema";
import { arrangementLabel, employerLabelForTitle, responseTimesHidden, wordingText } from "@/lib/jobs/public-wording";
import { publicOrgNameOr } from "@/lib/org/public-org-name";
import { CONFIDENTIAL_EMPLOYER_NAME, isConfidentialPosting } from "@/lib/org/candidate-facing-employer";
import { normalizeVideoPrompt } from "@/lib/jobs/video-prompt";
import { roleFailsProtectedCheck } from "@/lib/jobs/protected-content";

export const CANDIDATE_POSITION_COLUMNS = "id,title,department,location,work_model,employment_type,seniority,description,requirements,preferred_requirements,compensation,compensation_visibility,primary_timezone,timezone_overlap_hours,work_authorization,published_at,openings,status" as const;
type PositionRow = Pick<Database["public"]["Tables"]["positions"]["Row"], "id" | "title" | "department" | "location" | "work_model" | "employment_type" | "seniority" | "description" | "requirements" | "preferred_requirements" | "compensation" | "compensation_visibility" | "primary_timezone" | "timezone_overlap_hours" | "work_authorization" | "published_at" | "openings" | "status">;
function toReqStrings(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((r) => {
      if (typeof r === "string") return r;
      if (r && typeof r === "object") {
        const o = r as { label?: unknown; text?: unknown; name?: unknown };
        const v = o.label ?? o.text ?? o.name;
        return typeof v === "string" ? v : null;
      }
      return null;
    })
    .filter((v): v is string => !!v && v.trim().length > 0);
}

type PostingWording = {
  headline: string;
  work_arrangement: string;
  location_line: string;
  /** Set only for a confidential posting. */
  employer_label: string;
  response_times: string;
  /** The posting's closing date (YYYY-MM-DD), empty when not set. */
  application_deadline: string;
};

/**
 * The role's own wording for its public page (see public-wording.ts). anon
 * has no grant on intake_context, so these are read server-side as single
 * JSON paths, for roles that have already passed every public gate; nothing
 * else of intake_context is fetched. A failed read returns nothing, and each
 * page falls back to its derived lines.
 */
export async function readPostingWording(ids: string[]): Promise<Map<string, PostingWording>> {
  const out = new Map<string, PostingWording>();
  if (ids.length === 0) return out;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("positions")
      .select(
        "id," +
          "headline:intake_context->posting->>headline," +
          "work_arrangement:intake_context->posting->>work_arrangement," +
          "location_line:intake_context->posting->>location_line," +
          "employer_label:intake_context->posting->>employer_label," +
          "response_times:intake_context->posting->>response_times," +
          "confidentiality:intake_context->posting->>confidentiality," +
          "application_deadline:intake_context->posting->>application_deadline",
      )
      .in("id", ids);
    for (const row of (data ?? []) as unknown as Array<Record<string, unknown>>) {
      if (typeof row?.id !== "string") continue;
      out.set(row.id, {
        headline: wordingText(row.headline),
        work_arrangement: wordingText(row.work_arrangement),
        location_line: wordingText(row.location_line),
        employer_label: isConfidentialPosting(row.confidentiality)
          ? wordingText(row.employer_label)
          : "",
        response_times: wordingText(row.response_times),
        application_deadline:
          typeof row.application_deadline === "string" ? row.application_deadline.trim() : "",
      });
    }
  } catch {
    out.clear();
  }
  return out;
}


export async function buildCandidatePosition(supabase: SupabaseClient<Database>, pos: PositionRow, privateAccess = false) {
    const desc = (pos.description ?? "").trim();
    const reqs = toReqStrings(pos.requirements);
    if (desc.length < 80 || reqs.length === 0) return null;

    const { data: questions, error: qErr } = await supabase
      .from("screening_questions")
      .select("id,question,answer_type,required,options,display_order,why_asked")
      .eq("position_id", pos.id)
      .order("display_order", { ascending: true });
    if (qErr) throw new Error(privateAccess ? "Role unavailable" : qErr.message);

    const { data: locs, error: locationError } = await supabase
      .from("position_locations")
      .select("city,region,country,country_code,work_model,headcount,is_primary,display_order")
      .eq("position_id", pos.id)
      .order("display_order", { ascending: true });

    if (privateAccess && locationError) throw new Error("Role unavailable");
    let employer: { name?: string; logo_url?: string | null } | null = null;
    let postingRow: Record<string, unknown> | null = null;
    if (privateAccess) {
      const { data: owner } = await supabase.from("positions").select("organizations(name,logo_url)").eq("id", pos.id).maybeSingle();
      employer = owner?.organizations ?? null;
      // Select only the same posting fields as public_position_posting, never the JSON object.
      const { data: safePosting, error } = await supabase.from("positions").select(
        "application_deadline:intake_context->posting->>application_deadline,confidentiality:intake_context->posting->>confidentiality,onsite_days:intake_context->posting->onsite_days,work_authorization_note:intake_context->posting->>work_authorization_note,company_intro:intake_context->posting->>company_intro,benefits:intake_context->posting->>benefits,languages:intake_context->posting->>languages,travel:intake_context->posting->>travel,accessibility_note:intake_context->posting->>accessibility_note,eeo_statement:intake_context->posting->>eeo_statement,responsibilities:intake_context->>responsibilities"
      ).eq("id", pos.id).maybeSingle();
      if (error) throw new Error("Role unavailable");
      postingRow = safePosting as Record<string, unknown> | null;
    } else {
      const { data: employerRow } = await supabase.rpc("public_position_employer", { _id: pos.id });
      employer = employerRow as typeof employer;
      const { data: publicPosting } = await supabase.rpc("public_position_posting", { _id: pos.id });
      postingRow = publicPosting as Record<string, unknown> | null;
    }
    const posting = ((postingRow ?? {}) as Record<string, unknown>) as Record<string, string>;
    const rawOnsiteDays = ((postingRow ?? {}) as Record<string, unknown>).onsite_days;
    const onsite_days = typeof rawOnsiteDays === "number" ? rawOnsiteDays : null;
    const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
    const deadline = str(posting.application_deadline);
    const deadlinePassed = deadline ? new Date(`${deadline}T23:59:59`) < new Date() : false;
    const confidential = isConfidentialPosting(posting.confidentiality);
    const p = pos as Record<string, unknown>;
    const comp = resolveCompensation(
      pos.compensation,
      p.compensation_visibility as string | null,
    );
    // The primary location drives both the public fact line and the locale
    // used for placeholders (e.g. the phone input's country prefix).
    const primaryLoc = (locs ?? []).find((l) => l.is_primary) ?? (locs ?? [])[0];

    // The role's own wording for this page; each is empty when not set.
    const own = (await readPostingWording([pos.id])).get(pos.id);
    const headline = own?.headline ?? "";
    const ownArrangement = own?.work_arrangement ?? "";
    const employerLabel = confidential ? (own?.employer_label ?? "") : "";

    // The seven deciding facts are resolved server-side so the board card, the
    // detail page and the JSON-LD can never drift apart.
    const facts = buildPublicJobFacts({
      compensation: pos.compensation,
      compensation_visibility: p.compensation_visibility as string | null,
      work_model: pos.work_model,
      onsite_days: (posting as Record<string, unknown>).onsite_days,
      location: canonicalLocation(pos.location, primaryLoc),
      primary_timezone: p.primary_timezone as string | null,
      timezone_overlap_hours: p.timezone_overlap_hours,
      work_authorization: p.work_authorization,
      work_authorization_note: str(posting.work_authorization_note) || null,
      employment_type: pos.employment_type,
      published_at: pos.published_at,
      description: desc,
      work_arrangement_statement: ownArrangement || null,
      location_line: own?.location_line || null,
    });

    // How long applying takes: this posting's own completed submissions once
    // there are enough of them, and until then (or on a failed read) the
    // estimate for this form's questions.
    // Structured screening pilot: the job's own short questions replace the
    // standard ones on the form while its switch is on (screening/structured.ts).
    const { loadStructuredScreening } = await import("@/lib/screening/structured.server");
    const structured = await loadStructuredScreening(pos.id);
    // One-line answers are quick: a pilot job's form is quoted at the default.
    const effortDefault = applyEffortDefault(structured.enabled ? [] : (questions ?? []));
    let applyEffort = effortDefault;
    // The measured median comes from the standard form; a pilot job keeps the
    // estimate for its own form until it has completions of its own.
    if (!structured.enabled) try {
      const { data: effortRow } = await (
        supabase.rpc as unknown as (
          fn: string,
          args: Record<string, unknown>,
        ) => Promise<{ data: unknown; error: unknown }>
      )("public_application_effort", { _position_id: pos.id });
      applyEffort = resolveApplyEffort(effortRow, effortDefault);
    } catch {
      applyEffort = effortDefault;
    }

    // The hiring team's optional intro-video question. anon has no grant on
    // intake_context and the public_position_posting whitelist does not carry
    // this key, so it is read here, server-side and only after every public
    // gate above has passed, as one JSON path: nothing else of intake_context
    // is fetched or returned. A failed read means no prompt, never a broken page.
    let videoPrompt: string | null = null;
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: promptRow } = await supabaseAdmin
        .from("positions")
        .select("video_prompt:intake_context->posting->>video_prompt")
        .eq("id", pos.id)
        .maybeSingle();
      videoPrompt = normalizeVideoPrompt(
        (promptRow as { video_prompt?: unknown } | null)?.video_prompt,
      );
    } catch {
      videoPrompt = null;
    }

    return {
      // B1: never syndicated (JSON-LD, boards) while any role text fails the detector.
      syndicate: !privateAccess && !roleFailsProtectedCheck({ ...pos, screening_questions: questions ?? [] }),
      id: pos.id,
      title: pos.title,
      department: pos.department,
      location: canonicalLocation(pos.location, primaryLoc),
      work_model: pos.work_model,
      employment_type: pos.employment_type,
      seniority: pos.seniority,
      description: desc,
      requirements: reqs,
      preferred_requirements: toReqStrings(pos.preferred_requirements),
      compensation_display: comp.display,
      compensation_public: resolvePublicSalary(
        pos.compensation,
        p.compensation_visibility as string | null,
      ),
      facts,
      apply_effort: applyEffort,
      onsite_days,
      country_code: (primaryLoc?.country_code ?? "").toUpperCase() || null,

      published_at: pos.published_at,
      openings: (pos as { openings?: number }).openings ?? 1,
      accepting_applications:
        (pos as { status?: string }).status === "active" && !deadlinePassed,
      company_intro: str(posting.company_intro),
      responsibilities: str(posting.responsibilities),
      benefits: str(posting.benefits),
      languages: str(posting.languages),
      travel: travelText(posting.travel),
      work_authorization_note: str(posting.work_authorization_note),
      accessibility_note: str(posting.accessibility_note),
      eeo_statement: str(posting.eeo_statement),
      /** Optional question the hiring team would like the intro video to answer. */
      video_prompt: videoPrompt,
      application_deadline: deadline || null,
      deadline_passed: deadlinePassed,
      confidential,
      locations: (locs ?? []).map((l) => ({
        city: l.city,
        region: l.region,
        country: l.country,
        work_model: l.work_model,
        headcount: l.headcount,
        is_primary: l.is_primary,
      })),
      organization_logo_url: (() => {
        if (confidential) return null;
        const raw = employer?.logo_url ?? null;
        const trimmed = typeof raw === "string" ? raw.trim() : "";
        return /^https:\/\//i.test(trimmed) ? trimmed : null;
      })(),
      organization_name: confidential
        ? employerLabel || CONFIDENTIAL_EMPLOYER_NAME
        : publicOrgNameOr(employer?.name, "Hiring Organization"),
      /** The employer as a page title or link preview names it. */
      organization_title_name: confidential
        ? employerLabelForTitle(employerLabel) || CONFIDENTIAL_EMPLOYER_NAME
        : publicOrgNameOr(employer?.name, "Hiring Organization"),
      /** The role's first line, shown under the title; empty when not set. */
      headline,
      /** The role's own work-arrangement statement; null when not set. */
      work_arrangement_statement: ownArrangement || null,
      /** See PublicPositionSummary.work_arrangement_label. */
      work_arrangement_label: ownArrangement
        ? arrangementLabel(ownArrangement) || (false as const)
        : null,
      /** True when the role leaves response-time promises off its page. */
      hide_response_times: responseTimesHidden(own?.response_times),
      // A pilot job asks its structured questions instead: the standard list
      // is empty on the form while the switch is on.
      questions: structured.enabled
        ? []
        : (questions ?? []).map((q) => ({
            id: q.id,
            question: q.question,
            answer_type: q.answer_type,
            required: q.required,
            options: q.options as string[] | null,
            why_asked: (q.why_asked as string | null) ?? null,
          })),
      /** Structured screening pilot; null on every other job. Pass rules stay on the server. */
      structured_screening: structured.enabled
        ? {
            consent_text: STRUCTURED_CONSENT_TEXT,
            questions: structured.questions.map((q) => ({
              key: q.key,
              label: q.label,
              type: q.type,
              options: q.options,
              required: q.required,
              section: q.section,
              sort_order: q.sort_order,
              help: q.help,
              unit: q.unit,
              show_when: q.show_when,
            })),
          }
        : null,
    };
}
