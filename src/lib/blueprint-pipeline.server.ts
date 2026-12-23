// Runs the express-onboarding preparation for one role, end to end:
// read the job description → review permitted public company information →
// generate the Role Blueprint → apply it to the position, rubric and screening
// questions → notify the client and the TaaSFlow team.
//
// Server only. Never throws: every failure lands in positions.blueprint_status
// = 'failed' with a reason a human can act on and retry.

import { blueprintReadyNotificationTitle, blueprintReadyRoleTitle } from "@/lib/blueprint-ready-title";
import {
  generateBlueprint,
  readJobDescription,
  researchCompany,
  type CompanyResearch,
  type RoleBlueprint,
} from "./blueprint-engine.server";
import { normalizeTravelExpectation, normalizeTimezoneAnchor } from "@/lib/requisition-schema";
import {
  BLUEPRINT_MAX_AUTO_ATTEMPTS,
  BLUEPRINT_RERUN_FLAG,
  BLUEPRINT_RUNNABLE_STATUSES,
  BLUEPRINT_STALE_MS,
  isBlueprintInProgress,
  isBlueprintStale,
} from "@/lib/blueprint-trigger";
import { screenBlueprintCriteria } from "@/lib/positions/protected-criteria-fields";
import { hasProtectedCriteria } from "@/lib/scoring/protected-attributes";
import {
  planScreeningMerge,
  type BlueprintScreeningEntry,
  type StoredScreeningQuestion,
} from "@/lib/positions/screening-merge";


type Stage =
  | "queued"
  | "analyzing_jd"
  | "researching_company"
  | "drafting_blueprint"
  | "ready"
  | "failed";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

async function setStage(admin: Admin, positionId: string, stage: Stage, error?: string | null) {
  await admin
    .from("positions")
    .update({ 
      blueprint_status: stage, 
      blueprint_error: error ?? null,
      updated_at: new Date().toISOString()
    })
    .eq("id", positionId);
}

export interface BlueprintRunInput {
  positionId: string;
  organizationId: string;
  intakeId: string | null;
  roleTitle: string;
  companyName: string;
  companyWebsite: string;
  contactEmail: string;
  contactName: string;
  researchConsent: boolean;
  jdFile?: { bytes: Uint8Array; mime: string; filename: string } | null;
  jdPastedText?: string | null;
}

export async function runBlueprintPipeline(input: BlueprintRunInput): Promise<{ ok: boolean; reason?: string }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin as Admin;

  try {
    // 1 — Job description text
    await setStage(admin, input.positionId, "analyzing_jd");
    const jd = await readJobDescription({ pastedText: input.jdPastedText, file: input.jdFile });
    if (jd.text.trim().length < 40) {
      await setStage(admin, input.positionId, "failed", jd.reason ?? "job_description_unreadable");
      return { ok: false, reason: jd.reason ?? "job_description_unreadable" };
    }
    await admin
      .from("positions")
      .update({ jd_text: jd.text.slice(0, 100000), jd_source: jd.source })
      .eq("id", input.positionId);

    // 2 — Permitted public company research
    let research: CompanyResearch | null = null;
    if (input.researchConsent && input.companyWebsite) {
      await setStage(admin, input.positionId, "researching_company");
      research = await researchCompany(input.companyWebsite);
      await admin
        .from("positions")
        .update({
          company_research: {
            ok: research.ok,
            url: research.url,
            pages: research.pages,
            reason: research.reason ?? null,
            fetched_at: research.fetched_at,
            chars: research.text.length,
          },
        })
        .eq("id", input.positionId);
    }

    // 3 — Generate
    await setStage(admin, input.positionId, "drafting_blueprint");
    const result = await generateBlueprint({
      roleTitle: input.roleTitle,
      companyName: input.companyName,
      companyWebsite: input.companyWebsite,
      jobDescription: jd.text,
      research,
    });
    if (!result.ok) {
      console.error("[runBlueprintPipeline] generate failed", result.reason);
      await setStage(admin, input.positionId, "failed", result.reason);
      return { ok: false, reason: result.reason };
    }
    const bp = result.blueprint;

    // 4 — Apply to the position so every downstream system (scoring, job board,
    //     sourcing) sees real values, not an empty shell.
    await applyBlueprintToPosition(admin, input.positionId, bp, jd.text);
    // The stored blueprint lists the role's real questions (the client's own
    // first, tagged), not only the drafted ones (round 3, #3).
    const screening = await applyScreeningQuestions(admin, input.positionId, bp);
    const storedBlueprint = screening ? { ...bp, screening_questions: screening } : bp;
    await enrichOrganization(admin, input.organizationId, bp);

    // An edit to the job description or must-haves made while this run was
    // in flight could not be read by it. The save leaves a marker in the
    // brief; honouring it here queues one more run instead of calling a
    // brief built from the old description "ready".
    const { data: latest } = await admin
      .from("positions")
      .select("intake_context")
      .eq("id", input.positionId)
      .maybeSingle();
    const latestContext = (latest?.intake_context ?? {}) as Record<string, unknown>;
    const rerunRequested = Boolean(latestContext[BLUEPRINT_RERUN_FLAG]);
    const { [BLUEPRINT_RERUN_FLAG]: _rerun, ...contextWithoutFlag } = latestContext;

    await admin
      .from("positions")
      .update({
        blueprint: storedBlueprint as unknown as Record<string, unknown>,
        blueprint_status: rerunRequested ? "queued" : "ready",
        blueprint_error: null,
        blueprint_model: bp.model,
        blueprint_generated_at: bp.generated_at,
        ...(rerunRequested
          ? { blueprint_attempts: 0, intake_context: contextWithoutFlag }
          : {}),
      })
      .eq("id", input.positionId);

    if (rerunRequested) {
      // The next run (started by the role page or the drain) sends the
      // "ready" notice, so the client is told once, about the current brief.
      return { ok: true, reason: "rerun_queued" };
    }

    if (input.intakeId) {
      await admin
        .from("intake_submissions")
        .update({ workspace_status: "ready", requisition_pending: false })
        .eq("id", input.intakeId);
    }

    await notifyReady(admin, input, bp);
    return { ok: true };
  } catch (err) {
    const reason = `pipeline_error:${(err as Error).message?.slice(0, 200)}`;
    console.error("[blueprint] pipeline failed", { positionId: input.positionId, err });
    try {
      await setStage(admin, input.positionId, "failed", reason);
    } catch {
      /* nothing more we can do */
    }
    return { ok: false, reason };
  }
}

/* ------------------------------------------------------------------ */

/** True for values a human clearly has not filled in yet. */
function isEmptyValue(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "object") {
    const keys = Object.keys(v as object);
    if (keys.length === 0) return true;
    // For requirement-like objects, if all fields are empty, it's empty.
    return Object.values(v as object).every((val) => isEmptyValue(val));
  }
  return false;
}

async function applyBlueprintToPosition(
  admin: Admin,
  positionId: string,
  bp: RoleBlueprint,
  jdText: string,
) {
  const { data: current } = await admin
    .from("positions")
    .select(
      "description, requirements, preferred_requirements, dealbreakers, evaluation_weights, " +
        "department, location, work_model, employment_type, seniority, openings, " +
        "travel_expectation, primary_timezone, compensation, work_authorization, " +
        "intake_context, blueprint_generated_at",
    )
    .eq("id", positionId)
    .maybeSingle();

  const existingContext = (current?.intake_context ?? {}) as Record<string, unknown>;

  // A blueprint has already been applied to this role once, so a person may
  // have edited these fields since. Generated values are gap-fillers only:
  // they never replace data a client or staff member already provided.
  // Generated criteria pass the protected-attribute detector before they are
  // saved. A flagged item is held back with its suggested rewrite for a
  // person to accept; it is never rewritten or saved as generated.
  const screened = screenBlueprintCriteria(bp);
  const requirements = screened.mustHaves.map((label) => ({ label, kind: "skill", weight: 1 }));
  const preferred = screened.niceToHaves.map((label) => ({ label }));
  const dealbreakers = screened.dealbreakers.map((label) => ({ label }));
  const compensation =
    bp.compensation.note || bp.compensation.min || bp.compensation.max
      ? {
          note: bp.compensation.note,
          currency: bp.compensation.currency,
          min: bp.compensation.min,
          max: bp.compensation.max,
          generated: true,
        }
      : {};

  const generated: Record<string, unknown> = {
    description: (current?.description ?? "").trim() || jdText.slice(0, 20000),
    department: bp.role.department || null,
    location: bp.role.location || null,
    work_model: bp.role.work_model || null,
    employment_type: bp.role.employment_type || null,
    seniority: bp.role.seniority || null,
    openings: bp.role.headcount,
    travel_expectation: normalizeTravelExpectation(bp.geography.travel_expectation) || null,
    primary_timezone: normalizeTimezoneAnchor(bp.geography.timezone_requirements) || null,
    requirements,
    preferred_requirements: preferred,
    dealbreakers,
    evaluation_weights: bp.rubric.weights,
    compensation,
    work_authorization: {
      note: bp.candidate_profile.work_authorization,
      countries: bp.geography.target_countries,
      target_titles: bp.sourcing_plan.target_titles,
    },
  };

  const patch: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(generated)) {
    const existing = (current as Record<string, unknown> | null)?.[key];
    // Never overwrite values a human already provided — generated content fills gaps only.
    if (!isEmptyValue(existing)) continue;
    if (isEmptyValue(value)) continue;
    patch[key] = value;
  }

  // intake_context is additive by construction: generated keys never replace a
  // key a human has already set on a retry.
  const generatedContext: Record<string, unknown> = {
    generated_by_blueprint: true,
    blueprint_version: bp.version,
    employer_value_proposition: bp.company.value_proposition,
    responsibilities: bp.responsibilities.join("\n"),
    experience: bp.candidate_profile.experience,
    education: bp.candidate_profile.education,
    languages: bp.candidate_profile.languages,
    industry_experience: bp.candidate_profile.industry_experience,
    certifications_list: bp.certifications,
    tools_platforms: bp.tools_platforms,
    nice_to_have_skills: screened.niceToHaves,
    timezone_requirements: bp.geography.timezone_requirements,
    open_worldwide: bp.geography.open_worldwide,
    hiring_timeline: bp.timeline.hiring_urgency,
    time_to_hire: bp.timeline.time_to_hire,
    target_start_date: bp.timeline.target_start_date,
    currency: bp.compensation.currency,
    budget_min: bp.compensation.min,
    budget_max: bp.compensation.max,
    target_company_types: bp.sourcing_plan.target_company_types,
    include_keywords: bp.sourcing_plan.include_keywords,
    exclude_keywords: bp.sourcing_plan.exclude_keywords,
    disqualifiers: screened.disqualifiers,
    additional_context: bp.role.summary,
  };
  const mergedContext: Record<string, unknown> = { ...existingContext };
  for (const [key, value] of Object.entries(generatedContext)) {
    if (!isEmptyValue(existingContext[key])) continue;
    if (isEmptyValue(value)) continue;
    mergedContext[key] = value;
  }
  // Replaced, not merged: it describes this run's output.
  mergedContext.held_back_generated_criteria = screened.held;
  patch.intake_context = mergedContext;

  await admin.from("positions").update(patch).eq("id", positionId);
}

/**
 * Merges the generated screening questions into the role's own (QA 18 Dec
 * round 3, #3 data loss). The client's questions are never removed or
 * changed; generated ones only fill the free places up to five, each with the
 * must-have it tests and why it is asked (the publish gate's rules). Returns
 * the role's questions as the blueprint should list them, each tagged with its
 * origin, or null when they could not be read (the blueprint then keeps the
 * generated list, as before).
 */
async function applyScreeningQuestions(
  admin: Admin,
  positionId: string,
  bp: RoleBlueprint,
): Promise<BlueprintScreeningEntry[] | null> {
  const [{ data: existing, error }, { data: prior }] = await Promise.all([
    admin
      .from("screening_questions")
      .select("id,question,answer_type,required,dealbreaker,must_have,why_asked,options,display_order")
      .eq("position_id", positionId)
      .order("display_order", { ascending: true }),
    admin.from("positions").select("blueprint").eq("id", positionId).maybeSingle(),
  ]);
  // Never write on a failed read: an empty list here would add five questions
  // beside ones we could not see.
  if (error) return null;

  // A pay question drafted as free text can state a range the role does not
  // have: the screening dealbreaker asked about "R$3,500–R$4,500" while the
  // job page and the client brief both advertised "R$3,500 – R$5,000", so a
  // candidate could be disqualified against a ceiling nobody published
  // (audit #4, M12). When the role has a stored range, the question is written
  // from it, so the two cannot disagree.
  const compQuestion = (original: string): string => {
    const isPayQuestion =
      /\b(compensation|salary|pay|remuneration|remunera|sal[áa]rio)\b/i.test(original);
    if (!isPayQuestion) return original;
    const min = bp.compensation?.min;
    const max = bp.compensation?.max;
    if (min == null || max == null) return original;
    const cur = String(bp.compensation?.currency ?? "").trim();
    const money = (n: number) => `${cur ? `${cur} ` : ""}${Number(n).toLocaleString("en-US")}`;
    return (
      `This role pays ${money(Number(min))}–${money(Number(max))} per month. ` +
      `Does that work for you?`
    );
  };

  const priorList = (prior?.blueprint as { screening_questions?: unknown } | null)?.screening_questions;
  const previouslyGenerated = Array.isArray(priorList)
    ? priorList
        .filter((e) => e && typeof e === "object" && (e as { origin?: unknown }).origin !== "client")
        .map((e) => String((e as { question?: unknown }).question ?? ""))
    : [];

  const plan = planScreeningMerge({
    existing: (existing ?? []) as StoredScreeningQuestion[],
    generated: bp.screening_questions ?? [],
    mustHaves: bp.must_have_skills ?? [],
    rewrite: (q) => (q.dealbreaker ? compQuestion(q.question) : q.question),
    // A generated question that asks for a protected attribute is not saved
    // (screenBlueprintCriteria records it, with its rewrite, on the role).
    exclude: (q) => hasProtectedCriteria(q.question),
    previouslyGenerated,
  });
  if (plan.insert.length > 0) {
    const { error: insErr } = await admin
      .from("screening_questions")
      .insert(plan.insert.map((r) => ({ ...r, position_id: positionId })));
    if (insErr) {
      console.error("[blueprint] screening questions insert failed", insErr.message);
      // Nothing was added: the blueprint lists only what the role has.
      return plan.final.slice(0, (existing ?? []).length);
    }
  }
  return plan.final;
}

async function enrichOrganization(admin: Admin, organizationId: string, bp: RoleBlueprint) {
  const { data: org } = await admin
    .from("organizations")
    .select("industry, headquarters")
    .eq("id", organizationId)
    .maybeSingle();
  const patch: Record<string, unknown> = {};
  if (!org?.industry && bp.company.industry) patch.industry = bp.company.industry;
  if (!org?.headquarters && bp.company.headquarters) patch.headquarters = bp.company.headquarters;
  if (Object.keys(patch).length > 0) {
    await admin.from("organizations").update(patch).eq("id", organizationId);
  }
}

async function notifyReady(admin: Admin, input: BlueprintRunInput, bp: RoleBlueprint) {
  // The client's own role title, never the job description's (QA M6).
  let positionTitle: string | null = null;
  try {
    const { data: row } = await admin.from("positions").select("title").eq("id", input.positionId).maybeSingle();
    positionTitle = (row as { title?: string | null } | null)?.title ?? null;
  } catch {
    positionTitle = null;
  }
  const roleTitle = blueprintReadyRoleTitle(positionTitle, input.roleTitle, bp.role.title);

  // In-app: client admins + platform staff.
  try {
    const { data: members } = await admin
      .from("memberships")
      .select("user_id")
      .eq("organization_id", input.organizationId)
      .eq("status", "active");
    const rows = (members ?? []).map((m: { user_id: string }) => ({
      recipient_user_id: m.user_id,
      audience: "client" as const,
      organization_id: input.organizationId,
      event_type: "position_updated" as const,
      title: blueprintReadyNotificationTitle(roleTitle),
      body: "Review and edit the generated brief, rubric and screening questions.",
      link_path: `/client/positions/${input.positionId}`,
      // The role it is about, so the bell groups by role and drops the row
      // once the role is deleted.
      entity_type: "position",
      entity_id: input.positionId,
    }));
    if (rows.length > 0) await admin.from("notifications").insert(rows);
  } catch (err) {
    console.error("[blueprint] in-app notify failed", err);
  }

  // Email the client contact.
  try {
    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    await sendTemplateEmail("role-blueprint-ready", input.contactEmail, {
      idempotencyKey: `blueprint-ready-${input.positionId}`,
      templateData: {
        contactName: input.contactName,
        roleTitle,
        companyName: input.companyName,
        openQuestions: bp.open_questions,
        mustHaves: bp.must_have_skills.slice(0, 6),
        reviewUrl: absoluteUrl(`/client/positions/${input.positionId}`),
      },
    });
  } catch (err) {
    console.error("[blueprint] client email failed", err);
  }

}

export function absoluteUrl(path: string): string {
  const base = (process.env.PUBLIC_SITE_URL || "https://taasflow.com").replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Runs the blueprint pipeline for a single position, resolving the input data
 * either from an associated intake submission or directly from the
 * position + organization + creator profile. This is the canonical entry point
 * used by the public intake, client onboarding, retry buttons, and backfill jobs.
 */
/**
 * When the analysis last moved to a new stage. positions.updated_at is NOT a
 * reliable heartbeat: every edit to the role (wizard save, submit, owner
 * assignment) touches it, so a dead run on a role being edited looked alive
 * until the role went live, and after that nothing reclaims it (GTM Recruiter,
 * 22 Dec: stuck on "researching_company" while staff edited the role for 14
 * minutes). The row-audit trigger records every blueprint_status change, so the
 * newest change is the real heartbeat. Falls back to updated_at when the audit
 * read gives nothing.
 */
export async function blueprintHeartbeatAt(
  admin: Admin,
  positionId: string,
  fallback: string | null,
): Promise<string | null> {
  try {
    const { data } = await admin
      .from("audit_events")
      .select("created_at, after:after_state->>blueprint_status, before:before_state->>blueprint_status")
      .eq("entity_id", positionId)
      .eq("action", "UPDATE")
      .order("created_at", { ascending: false })
      .limit(60);
    const rows = (data ?? []) as Array<{ created_at: string; after: string | null; before: string | null }>;
    const change = rows.find((r) => r.after != null && r.after !== r.before);
    return change?.created_at ?? fallback;
  } catch {
    return fallback;
  }
}

export async function runBlueprintForPosition(
  positionId: string,
  opts: { force?: boolean } = {},
): Promise<{ ok: boolean; reason?: string; status?: string }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const admin = supabaseAdmin as Admin;

  const { data: position } = await admin
    .from("positions")
    .select(
      "id, title, description, blueprint_status, blueprint_attempts, updated_at, " +
        "jd_file_path, jd_file_name, organization_id, created_by",
    )
    .eq("id", positionId)
    .maybeSingle();
  if (!position) return { ok: false, reason: "position_not_found" };

  const RUNNABLE = [...BLUEPRINT_RUNNABLE_STATUSES] as string[];
  const status = String(position.blueprint_status ?? "not_started") || "not_started";
  // A run that claimed the job and was then dropped (the request that carried
  // it ended) leaves the role "in progress" forever. Its heartbeat — updated_at,
  // touched at every stage — tells us it is dead, and it may be reclaimed.
  const heartbeat = isBlueprintInProgress(status)
    ? await blueprintHeartbeatAt(admin, positionId, position.updated_at as string | null)
    : (position.updated_at as string | null);
  const stale = isBlueprintStale(status, heartbeat);
  // A live run is never taken over — not even by a forced "Try analysis
  // again" from a second tab. Claiming it would start a second pipeline
  // writing stages, the description, the brief and screening questions over
  // the first, and both would email "ready".
  if (isBlueprintInProgress(status) && !stale) {
    return { ok: true, status, reason: "already_running" };
  }
  if (!RUNNABLE.includes(status) && !stale && !opts.force) {
    return { ok: true, status, reason: "already_running" };
  }

  const attempts = Number(position.blueprint_attempts ?? 0);
  if (!opts.force && attempts >= BLUEPRINT_MAX_AUTO_ATTEMPTS) {
    return { ok: false, reason: "attempt_limit_reached", status };
  }

  // Claim the job so concurrent drains / retries don't duplicate work. The
  // update is conditional, so of two callers exactly one gets the row back.
  const claimPatch = {
    blueprint_status: "analyzing_jd",
    blueprint_error: null,
    blueprint_attempts: attempts + 1,
    updated_at: new Date().toISOString(),
  };
  let claimQuery = admin.from("positions").update(claimPatch).eq("id", position.id);
  if (RUNNABLE.includes(status)) {
    claimQuery = claimQuery.or(
      `blueprint_status.in.(${RUNNABLE.filter(Boolean).join(",")}),blueprint_status.is.null`,
    );
  } else if (stale) {
    // Forced or not, a dead run is only reclaimed while it is still dead: if
    // its heartbeat moved since we read it, someone else has it.
    // The claim bumps blueprint_attempts, so matching the count we read means
    // nobody else reclaimed it in between (updated_at can't be used: any edit
    // to the role moves it).
    claimQuery = claimQuery
      .eq("blueprint_status", status)
      .eq("blueprint_attempts", attempts);
  } else {
    // Forced re-run of a finished analysis (ready/confirmed): only take it if
    // nobody moved it meanwhile.
    claimQuery = claimQuery.eq("blueprint_status", status);
  }
  const { data: claimed } = await claimQuery.select("id");
  if (!claimed || claimed.length === 0) {
    return { ok: true, reason: "already_running" };
  }

  // Resolve intake data; if none exists, derive from the position owner.
  const { data: intake } = await admin
    .from("intake_submissions")
    .select("id, organization_id, position_id, primary_email, company_name, payload")
    .eq("position_id", positionId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  let payload: Record<string, unknown> = {};
  let companyName = "";
  let companyWebsite = "";
  let contactEmail = "";
  let contactName = "";
  let researchConsent = true;
  let intakeId: string | null = null;

  if (intake) {
    payload = (intake.payload ?? {}) as Record<string, unknown>;
    companyName = intake.company_name ?? "";
    companyWebsite = typeof payload.companyWebsite === "string" ? payload.companyWebsite : "";
    contactEmail = intake.primary_email ?? "";
    contactName = typeof payload.firstName === "string" ? payload.firstName : "";
    researchConsent = payload.researchConsent !== false;
    intakeId = intake.id;
  } else {
    const { data: org } = await admin
      .from("organizations")
      .select("name, website")
      .eq("id", position.organization_id)
      .maybeSingle();

    const { data: user, error: userErr } = await admin.auth.admin.getUserById(position.created_by);
    if (userErr) console.error("[blueprint] getUserById failed", userErr);

    const meta = (user?.user?.user_metadata ?? {}) as Record<string, unknown>;
    companyName = org?.name ?? "";
    companyWebsite = org?.website ?? "";
    contactEmail = user?.user?.email ?? "";
    contactName =
      typeof meta.full_name === "string"
        ? meta.full_name
        : typeof meta.name === "string"
          ? meta.name
          : "";
    researchConsent = true;
    intakeId = null;
  }

  // Download JD file if present.
  let jdFile: { bytes: Uint8Array; mime: string; filename: string } | null = null;
  if (position.jd_file_path) {
    try {
      const { data: blob, error: dlErr } = await admin.storage
        .from("job-descriptions")
        .download(position.jd_file_path);
      if (!dlErr && blob) {
        jdFile = {
          bytes: new Uint8Array(await blob.arrayBuffer()),
          mime: blob.type || "application/pdf",
          filename: position.jd_file_name || "job-description.pdf",
        };
      }
    } catch (err) {
      console.error("[blueprint] jd download failed", err);
    }
  }

  return runBlueprintPipeline({
    positionId: position.id,
    organizationId: position.organization_id,
    intakeId,
    roleTitle: position.title ?? "",
    companyName,
    companyWebsite,
    contactEmail,
    contactName,
    researchConsent,
    jdFile,
    jdPastedText: position.description ?? "",
  });
}

export type { RoleBlueprint, CompanyResearch };
