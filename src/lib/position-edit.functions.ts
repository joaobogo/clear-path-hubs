import type { StaffActionContext } from "@/lib/staff-action-context";
import { roleProtectedFindings, protectedFindingsMessage } from "@/lib/jobs/protected-content";
// Shared wizard-based position editor. Auth: platform staff OR client_editor
// on the position's organization. Mirrors the public intake wizard 1:1 so
// admins and clients edit positions with the same questions candidates and
// clients answered during intake.
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import {
  SCREENING_MAX_QUESTIONS,
  SCREENING_MAX_REQUIRED,
  screeningTopicIssue,
} from "@/lib/screening-limits";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

import { assertWorkspaceAccess, assertWorkspaceWrite } from "@/lib/authz/workspace-access";
import { normalizeTravelExpectation } from "@/lib/requisition-schema";
import { positionShapeFor } from "@/lib/positions/field-registry";
import {
  analysisInputsChanged,
  choiceList,
  editFormToPositionPatch,
  positionToEditForm,
  roleIntakeAnswersShape,
  roleRequiredness,
  storedDescription,
  type RoleSaveData,
  type ScreeningInput,
} from "@/lib/positions/role-form";
import { BLUEPRINT_RERUN_FLAG, analysisDecision } from "@/lib/blueprint-trigger";
import { sanitizeInlineMarkup, stripInlineMarkup } from "@/lib/marketing/inline-format";
import { assertRoleFormCriteriaAllowed } from "@/lib/positions/protected-criteria-guard";
import { assertNoProtectedCriteria } from "@/lib/scoring/protected-attributes";
import { postingCopyFields } from "@/lib/positions/protected-criteria-fields";
import {
  PUBLIC_WORDING_KEYS,
  PUBLIC_WORDING_MAX,
  RESPONSE_TIMES_HIDDEN,
  wordingText,
} from "@/lib/jobs/public-wording";
import { assertNoCompoundDealbreakers } from "@/lib/positions/compound-dealbreaker";

async function getAdmin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as AnyRow;
}

async function loadPosition(positionId: string) {
  const s = await getAdmin();
  const { data: pos } = await s
    .from("positions")
    // The audit trail diffs before_state against after_state, and after_state is
    // the full row (select("*")). A four-column before made every other column
    // look newly set — ~75 bogus "field changes" on every brief save, which is
    // what the "…and N more field changes" tail was counting.
    .select("*")
    .eq("id", positionId)
    .maybeSingle();
  if (!pos) throw new Error("position_not_found");
  return pos as AnyRow;
}

/** Read access: any workspace member (including viewers) or platform staff. */
async function assertCanView(userId: string, positionId: string) {
  const pos = await loadPosition(positionId);
  const s = await getAdmin();
  await assertWorkspaceAccess(s, userId, pos.organization_id as string);
  return pos;
}

/**
 * Write access: editors/admins/staff — read-only viewers are refused.
 * Platform staff working the role from the admin console are acting in their
 * own console, not impersonating a client seat, so they may write here.
 */
async function assertCanEdit(userId: string, positionId: string) {
  const pos = await loadPosition(positionId);
  const s = await getAdmin();
  const access = await assertWorkspaceAccess(s, userId, pos.organization_id as string);
  if (!access.isStaff) {
    await assertWorkspaceWrite(s, userId, pos.organization_id as string);
  }
  return pos;
}


async function writeAudit(opts: {
  actor: string;
  action: string;
  entity_id: string;
  organization_id: string;
  before?: unknown;
  after?: unknown;
  trace_id: string;
}) {
  const s = await getAdmin();
  await s.from("audit_events").insert({
    actor_user_id: opts.actor,
    action: opts.action,
    entity_type: "position",
    entity_id: opts.entity_id,
    organization_id: opts.organization_id,
    before_state: (opts.before ?? null) as never,
    after_state: (opts.after ?? null) as never,
    trace_id: opts.trace_id,
  });
}

/** The screening-question columns that change a score or an eligibility decision. */
const SQ_SNAPSHOT = "id,question,answer_type,required,dealbreaker,must_have,preferred_answer";

const traceId = () =>
  `pe_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;

// The edit form and its mappings live in role-form.ts, shared with the
// intake handler, so an intake answer is always read back from where it was
// written (role-form-roundtrip.test.ts).
export type { ScreeningInput, PositionEditInitial } from "@/lib/positions/role-form";

export const getPositionForEditValidate = (i: unknown) => z.object({ id: z.string().uuid() }).parse(i);

export async function getPositionForEditHandler({ data, context }: {
  data: ReturnType<typeof getPositionForEditValidate>;
  context: StaffActionContext;
}) {
    await assertCanView(context.userId, data.id);
    const s = await getAdmin();
    const [posRes, screeningRes] = await Promise.all([
      s
        .from("positions")
        .select("*,organizations(id,name)")
        .eq("id", data.id)
        .maybeSingle(),
      s
        .from("screening_questions")
        .select("id,question,answer_type,options,required,dealbreaker,display_order,must_have,why_asked")
        .eq("position_id", data.id)
        .order("display_order", { ascending: true }),
    ]);
    const p = posRes.data as AnyRow;
    if (!p) throw new Error("position_not_found");
    return {
      ...positionToEditForm(p, (screeningRes.data ?? []) as AnyRow[]),
      // Not form fields: the editor reads them to decide whether a copy of
      // unsaved edits kept in the browser is older than the last save, and
      // where "Restore" puts an archived role.
      updated_at: (p.updated_at as string | null) ?? null,
      submitted_at: (p.submitted_at as string | null) ?? null,
      approved_at: (p.approved_at as string | null) ?? null,
    };
  }

export const getPositionForEdit = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(getPositionForEditValidate)
  .handler(getPositionForEditHandler);

/**
 * Field rules are not restated here: every position field's type, limits and
 * enum values come from the shared registry, so the intake wizard, the client
 * editor and the admin editor validate identically.
 */
type SaveInputData = RoleSaveData & { screening_questions: ScreeningInput[] };

const saveInput = z.object({
  id: z.string().uuid(),
  ...positionShapeFor("admin"),
  // The intake's own answers (time zones, sponsorship, stages, …), so every
  // intake answer can be edited and saved, not only the registry fields.
  ...roleIntakeAnswersShape,

  screening_questions: z
    .array(
      z.object({
        id: z.string().uuid().optional(),
        question: z.string().trim().min(3).max(500),
        // Every type the screening-questions tab can store: the editor sends
        // a role's questions back as they were loaded, so a narrower list
        // refused any save of a role with a long-text question.
        answer_type: z
          .enum(["text", "long_text", "number", "boolean", "single_choice", "multi_choice", "date", "file"])
          .default("text"),
        required: z.boolean().default(false),
        dealbreaker: z.boolean().default(false),
        must_have: z.string().trim().max(160).default(""),
        why_asked: z.string().trim().max(200).default(""),
        // A "Pick one" question's choices (test report 18 Dec). Left out by
        // callers that never edit choices: the stored ones are then kept.
        options: z.array(z.string().trim().min(1).max(120)).max(10).optional(),
      }),
    )
    .max(SCREENING_MAX_QUESTIONS, {
      message: `Keep it to ${SCREENING_MAX_QUESTIONS} screening questions or fewer.`,
    })
    .superRefine((qs, ctx) => {
      for (const q of qs) {
        const topic = screeningTopicIssue(q.question);
        if (topic) ctx.addIssue({ code: "custom", message: topic });
      }
    })
    .refine((qs) => qs.filter((q) => q.required).length <= SCREENING_MAX_REQUIRED, {

      message: `At most ${SCREENING_MAX_REQUIRED} screening questions can be mandatory — make the rest optional.`,
    })
    .default([]),
});

export const savePositionEditValidate = (i: unknown) => saveInput.parse(i) as unknown as SaveInputData;

export async function savePositionEditHandler({ data, context }: {
  data: ReturnType<typeof savePositionEditValidate>;
  context: StaffActionContext;
}) {
    const before = await assertCanEdit(context.userId, data.id);
    const trace_id = traceId();
    const s = await getAdmin();

    // Formatting tags are not content: length is measured on the words only.
    const description = sanitizeInlineMarkup(data.description);
    // One rule set with the edit screen: only what sourcing cannot start
    // without can refuse a save. Time zone, city, work model, seniority… are
    // hints ("Brief incomplete"), never errors.
    const required = roleRequiredness({ ...data, description: stripInlineMarkup(description) });
    const firstError = Object.values(required.errors)[0];
    if (firstError) throw new Error(firstError);

    // Criteria that state a protected attribute are refused with the
    // suggested wording; the editor shows the same findings inline with a
    // one-click "Use suggested wording". Never rewritten here.
    assertRoleFormCriteriaAllowed(data);

    // A dealbreaker asks for one requirement. A new or reworded one that
    // bundles two ("X as well as Y") is refused with the suggested split; a
    // dealbreaker already stored with the same wording never blocks the save.
    const { data: existingSQ } = await s
      .from("screening_questions")
      .select(SQ_SNAPSHOT)
      .eq("position_id", data.id);
    assertNoCompoundDealbreakers(data.screening_questions, { stored: (existingSQ ?? []) as AnyRow[] });

    // Preserve unknown intake_context/compensation/work_authorization fields
    const { data: existing } = await s
      .from("positions")
      .select(
        "intake_context,compensation,work_authorization,requirements,preferred_requirements,dealbreakers,location,work_model,description,jd_text,blueprint,status,blueprint_status,blueprint_attempts,updated_at,blueprint_error",
      )
      .eq("id", data.id)
      .maybeSingle();

    const patch: AnyRow = {
      ...editFormToPositionPatch(data, existing as AnyRow, { sanitizedDescription: description }),
      travel_expectation: normalizeTravelExpectation(data.travel) || null,
    };

    // A saved role is analysed without anyone pressing anything: a role whose
    // analysis never ran (or died) is queued again, and so is one whose job
    // description or must-haves just changed. The run itself happens in the
    // request the role page opens for it (ensureRoleAnalysis) — see
    // blueprint-trigger.ts for why it is not started inside this request.
    const decision = analysisDecision((existing ?? {}) as AnyRow);
    // Compared against the text the form was pre-filled with (the same
    // fallback chain), not the bare column: a file-JD role keeps its text in
    // jd_text and a null column read as "changed" on every untouched save.
    const inputsChanged = analysisInputsChanged(
      { description: storedDescription(existing ?? {}), requirements: existing?.requirements },
      { description: patch.description as string | null, requirements: patch.requirements },
    );
    let analysis: "queued" | "running" | "ready" | "rerun_requested" | "skipped" =
      decision.state === "running" ? "running" : decision.state === "skipped" ? "skipped" : "ready";
    if (decision.state === "running") {
      // The run in flight read the OLD description. It cannot be stopped
      // (it is carried by another request), so the brief is marked for one
      // more run; the pipeline honours the marker when it completes.
      if (inputsChanged) {
        (patch.intake_context as AnyRow)[BLUEPRINT_RERUN_FLAG] = new Date().toISOString();
        analysis = "rerun_requested";
      }
    } else if (decision.state !== "skipped" && (decision.state !== "ready" || inputsChanged)) {
      patch.blueprint_status = "queued";
      patch.blueprint_error = null;
      // A person's edit is a fresh start for the automatic retry budget.
      patch.blueprint_attempts = 0;
      analysis = "queued";
    }

    // B1: block (never silently rewrite) role text that screens on a protected attribute.
    {
      const findings = roleProtectedFindings({
        requirements: patch.requirements ?? existing?.requirements,
        preferred_requirements: patch.preferred_requirements ?? existing?.preferred_requirements,
        dealbreakers: patch.dealbreakers ?? existing?.dealbreakers,
        description: (patch.description as string | null) ?? null,
        jd_text: (patch.jd_text as string | null) ?? (existing?.jd_text as string | null) ?? null,
        intake_context: patch.intake_context ?? existing?.intake_context,
        screening_questions: (data as AnyRow).screening_questions ?? [],
      });
      if (findings.length) throw new Error(protectedFindingsMessage(findings));
    }

    const { data: after, error } = await s
      .from("positions")
      .update(patch)
      .eq("id", data.id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);

    // Sync screening questions: delete removed, upsert kept/new, keep order
    const existingIds = new Set(((existingSQ ?? []) as AnyRow[]).map((r) => r.id));
    const keepIds = new Set(
      data.screening_questions.map((q) => q.id).filter((v): v is string => !!v),
    );
    const toDelete = [...existingIds].filter((id) => !keepIds.has(id));
    if (toDelete.length > 0) {
      const { error: dErr } = await s
        .from("screening_questions")
        .delete()
        .in("id", toDelete);
      if (dErr) throw new Error(dErr.message);
    }
    // Choices are written only when they differ from the stored ones, so a
    // question saved elsewhere with {label, value} choices keeps its values.
    const storedChoices = new Map<string, string[]>();
    if (data.screening_questions.some((q) => Array.isArray(q.options) && q.id)) {
      const { data: rows } = await s
        .from("screening_questions")
        .select("id,options")
        .eq("position_id", data.id);
      for (const r of (rows ?? []) as AnyRow[]) storedChoices.set(String(r.id), choiceList(r.options));
    }
    for (let i = 0; i < data.screening_questions.length; i++) {
      const q = data.screening_questions[i];
      const choices = Array.isArray(q.options) ? q.options : null;
      const choicesChanged =
        choices !== null &&
        (!q.id || JSON.stringify(storedChoices.get(q.id) ?? []) !== JSON.stringify(choices));
      const row = {
        position_id: data.id,
        question: q.question,
        answer_type: q.answer_type,
        required: q.required,
        dealbreaker: q.dealbreaker,
        must_have: q.must_have || null,
        why_asked: q.why_asked || null,
        display_order: i,
        ...(choicesChanged ? { options: choices } : {}),
      };

      if (q.id && existingIds.has(q.id)) {
        const { error: uErr } = await s
          .from("screening_questions")
          .update(row)
          .eq("id", q.id);
        if (uErr) throw new Error(uErr.message);
      } else {
        const { error: iErr } = await s.from("screening_questions").insert(row);
        if (iErr) throw new Error(iErr.message);
      }
    }

    await writeAudit({
      actor: context.userId,
      action: "position.edit_wizard",
      entity_id: data.id,
      organization_id: before.organization_id,
      before,
      after,
      trace_id,
    });

    // Changed criteria rescore every match on the role through the full
    // pipeline and recompute eligibility; admins get a one-line summary.
    // The save has already succeeded, so a failure here is logged, not thrown.
    let rescore: { queued: number; changed: boolean } | null = null;
    try {
      const { data: afterSQ } = await s
        .from("screening_questions")
        .select(SQ_SNAPSHOT)
        .eq("position_id", data.id);
      const { rescoreAfterCriteriaChange } = await import("./scoring/requirement-change-rescore.server");
      const out = await rescoreAfterCriteriaChange({
        admin: s,
        positionId: data.id,
        organizationId: before.organization_id ?? null,
        title: (after?.title as string | null) ?? data.title,
        before: { ...before, screening_questions: (existingSQ ?? []) as AnyRow[] },
        after: { ...(after ?? {}), screening_questions: (afterSQ ?? []) as AnyRow[] },
        actorUserId: context.userId,
        savedAt: (after?.updated_at as string | null) ?? null,
        trace_id,
      });
      rescore = { queued: out.queued, changed: out.changed };
    } catch (err) {
      console.error("[position-edit] rescore after criteria change failed", data.id, (err as Error)?.message);
    }

    return { ok: true as const, trace_id, position: after, analysis, brief_missing: required.missing, rescore };
  }

export const savePositionEdit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(savePositionEditValidate)
  .handler(savePositionEditHandler);

const publishInput = z.object({
  id: z.string().uuid(),
  company_intro: z.string().max(4000).default(""),
  benefits: z.string().max(4000).default(""),
  languages: z.string().max(500).default(""),
  travel: z.string().max(300).default(""),
  work_authorization_note: z.string().max(600).default(""),
  accessibility_note: z.string().max(1500).default(""),
  eeo_statement: z.string().max(3000).default(""),
  brand_tone: z.string().max(60).default(""),
  application_deadline: z.string().max(40).default(""),
  confidentiality: z.enum(["public", "confidential", ""]).default("public"),
  // The role's own wording for its public page. Optional: a caller that does
  // not send one leaves the stored value as it is.
  headline: z.string().max(PUBLIC_WORDING_MAX.headline).optional(),
  work_arrangement: z.string().max(PUBLIC_WORDING_MAX.work_arrangement).optional(),
  location_line: z.string().max(PUBLIC_WORDING_MAX.location_line).optional(),
  employer_label: z.string().max(PUBLIC_WORDING_MAX.employer_label).optional(),
  response_times: z.enum(["", RESPONSE_TIMES_HIDDEN]).optional(),
  visibility: z.enum(["public", "private", "confidential"]).optional(),
});

/** Save job-post copy and optionally publish the role in one action. */
export const publishPositionValidate = (i: unknown) => publishInput.parse(i);

export const publishPositionHandler = createServerOnlyFn(async ({ data, context }: {
  data: ReturnType<typeof publishPositionValidate>;
  context: StaffActionContext;
}) => {
    const before = await assertCanEdit(context.userId, data.id);
    const trace_id = traceId();
    const s = await getAdmin();

    // Posting copy is candidate-facing: "Native Arabic speaker" in the
    // languages line or "Under 35" in the intro is refused with its rewrite.
    // The EEO statement is not read here (it names attributes to rule them out).
    assertNoProtectedCriteria(postingCopyFields(data), { roleTitle: (before.title as string | null) ?? null });

    const { data: existing } = await s
      .from("positions")
      .select("intake_context")
      .eq("id", data.id)
      .maybeSingle();
    const priorCtx = (existing?.intake_context ?? {}) as AnyRow;

    const patch: AnyRow = {
      intake_context: {
        ...priorCtx,
        posting: {
          ...((priorCtx.posting ?? {}) as AnyRow),
          company_intro: data.company_intro || "",
          benefits: data.benefits || "",
          languages: data.languages || "",
          travel: data.travel || "",
          work_authorization_note: data.work_authorization_note || "",
          accessibility_note: data.accessibility_note || "",
          eeo_statement: data.eeo_statement || "",
          brand_tone: data.brand_tone || "",
          application_deadline: data.application_deadline || "",
          confidentiality: data.confidentiality || "public",
          ...Object.fromEntries(
            PUBLIC_WORDING_KEYS.filter((k) => data[k] !== undefined).map((k) => [
              k,
              wordingText(data[k]),
            ]),
          ),
        },
      },
      travel_expectation: normalizeTravelExpectation(data.travel) || null,
      updated_at: new Date().toISOString(),
    };
    if (data.visibility) {
      // Going live runs the same gate as every other publish path, so the
      // job-post screen can't talk its way past payment or missing fields.
      if (data.visibility === "public" || data.visibility === "confidential") {
        const { assertPositionPublishable } = await import("./publish-gate.server");
        await assertPositionPublishable(s, data.id);
      }
      patch.visibility = data.visibility;
    }

    const { data: after, error } = await s
      .from("positions")
      .update(patch)
      .eq("id", data.id)
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);

    await writeAudit({
      actor: context.userId,
      action: data.visibility ? "position.publish" : "position.publish_draft",
      entity_id: data.id,
      organization_id: before.organization_id,
      before,
      after,
      trace_id,
    });

    return { ok: true as const, trace_id, position: after };
  });

export const publishPosition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(publishPositionValidate)
  .handler(publishPositionHandler);
