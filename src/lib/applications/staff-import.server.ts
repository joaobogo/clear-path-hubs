/**
 * Staff import of someone who applied for a role on another job board.
 *
 * Runs the public apply form's own write path (submitApplicationImpl) with the
 * same input the form sends, so the candidate, the CV file, the answers, the
 * match and the score come out exactly as a form application's. Differences,
 * all deliberate:
 *   - the candidate is not sent the application-received email;
 *   - no password, so no candidate account is created (they can claim the
 *     profile later by applying or signing up with the same address);
 *   - where they really applied is recorded for staff only: an audit record
 *     and a staff-only note on the match, never the application's source
 *     (the client's activity timeline shows that);
 *   - an email that already has an application for the role is refused, not
 *     merged.
 * Internal alerts (the team's new-application alert) fire as for any applicant.
 */
import { z } from "zod";
import { applySchema } from "@/lib/apply-schema";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Admin = any;

export const staffImportSchema = z.object({
  application: applySchema,
  /** Where the person applied, for staff ("Manatal (Adzuna)"). */
  source_label: z.string().trim().min(2).max(120),
  /** Staff-only note on the match. */
  internal_note: z.string().trim().max(4000).default(""),
});

export type StaffImportInput = z.input<typeof staffImportSchema>;

export async function staffImportApplication(
  raw: unknown,
  actorUserId: string,
  deps: { admin?: Admin } = {},
) {
  const input = staffImportSchema.parse(raw);
  // Never an account, so never a sign-in email.
  const application = { ...input.application, password: undefined };
  const s: Admin =
    deps.admin ?? (await import("@/integrations/supabase/client.server")).supabaseAdmin;

  const email = application.email.trim().toLowerCase();
  const { data: profiles } = await s.from("candidate_profiles").select("id").ilike("email", email);
  const ids = ((profiles ?? []) as Array<{ id: string }>).map((p) => p.id);
  if (ids.length) {
    const { data: existing } = await s
      .from("applications")
      .select("id")
      .eq("position_id", application.position_id)
      .in("candidate_profile_id", ids);
    if ((existing ?? []).length) {
      return { ok: false as const, code: "already_applied", application_ids: (existing as Array<{ id: string }>).map((a) => a.id) };
    }
  }

  const { submitApplicationImpl } = await import("@/lib/apply.server");
  const result = await submitApplicationImpl(application, { notifyCandidate: false });
  if (!result.ok) return { ok: false as const, code: "submit_failed", result };

  const { data: app } = await s
    .from("applications")
    .select("id,candidate_profile_id,cv_file_id")
    .eq("id", result.application_id)
    .maybeSingle();
  const [{ data: cvFile }, { data: pos }] = await Promise.all([
    app?.cv_file_id
      ? s.from("files").select("id,storage_path").eq("id", app.cv_file_id).maybeSingle()
      : Promise.resolve({ data: null }),
    s.from("positions").select("organization_id").eq("id", application.position_id).maybeSingle(),
  ]);
  const organizationId = (pos?.organization_id as string | null) ?? null;

  let noteId: string | null = null;
  if (input.internal_note && result.match_id) {
    const { addStructuredNote, writeNoteAudit } = await import("@/lib/notes/notes-access.server");
    const note = await addStructuredNote(
      s,
      {
        target: { kind: "candidate_match", id: result.match_id },
        body: input.internal_note,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        noteType: "screening" as any,
        clientShareable: false,
      },
      actorUserId,
    );
    noteId = note.note_id;
    await writeNoteAudit(s, {
      actor: actorUserId,
      action: "note_added",
      entityType: "candidate_match",
      entityId: result.match_id,
      organizationId: note.organization_id,
      after: { note_id: note.note_id, note_type: "screening", client_shareable: false },
    });
  }

  await s.from("audit_events").insert({
    actor_user_id: actorUserId,
    action: "application.staff_import",
    entity_type: "application",
    entity_id: result.application_id,
    organization_id: organizationId,
    after_state: {
      source_label: input.source_label,
      position_id: application.position_id,
      candidate_profile_id: app?.candidate_profile_id ?? null,
      match_id: result.match_id ?? null,
      cv_file_id: cvFile?.id ?? null,
      note_id: noteId,
      candidate_email_sent: false,
    },
  });

  return {
    ok: true as const,
    application_id: result.application_id,
    match_id: result.match_id ?? null,
    candidate_profile_id: app?.candidate_profile_id ?? null,
    cv_file_id: cvFile?.id ?? null,
    cv_storage_path: cvFile?.storage_path ?? null,
    note_id: noteId,
    reference: result.reference,
  };
}
