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

/** Where a staff import's CV waits between upload and import. */
export const STAFF_IMPORT_BUCKET = "cvs";
export const STAFF_IMPORT_PREFIX = "staff-imports/";

/**
 * A one-time upload link for an import's CV, so the file travels as a file
 * rather than inside the request. The import reads it back and removes it.
 */
export async function staffImportUploadUrl(deps: { admin?: Admin } = {}) {
  const s: Admin =
    deps.admin ?? (await import("@/integrations/supabase/client.server")).supabaseAdmin;
  const path = `${STAFF_IMPORT_PREFIX}${crypto.randomUUID()}.pdf`;
  const { data, error } = await s.storage.from(STAFF_IMPORT_BUCKET).createSignedUploadUrl(path);
  if (error) throw new Error(`upload_url_failed: ${error.message}`);
  return { path, signed_url: data.signedUrl as string, token: data.token as string };
}

const stagedApplication = applySchema.extend({
  cv: z.object({
    filename: z.string().min(1).max(255),
    mime: z.string().min(1).max(160),
    /** The upload link's path, instead of the file's bytes. */
    staging_path: z.string().startsWith(STAFF_IMPORT_PREFIX).max(200),
  }),
});

export const staffImportSchema = z.object({
  application: z.union([applySchema, stagedApplication]),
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
  const s: Admin =
    deps.admin ?? (await import("@/integrations/supabase/client.server")).supabaseAdmin;
  // A staged CV is read back into the form's own shape (bytes as base64).
  let stagingPath: string | null = null;
  let cv = input.application.cv as { filename: string; mime: string; base64?: string; staging_path?: string };
  if (cv.staging_path) {
    stagingPath = cv.staging_path;
    const { data: blob, error } = await s.storage.from(STAFF_IMPORT_BUCKET).download(stagingPath);
    if (error || !blob) return { ok: false as const, code: "staged_cv_missing" };
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    cv = { filename: cv.filename, mime: cv.mime, base64: btoa(bin) };
  }
  // Never an account, so never a sign-in email. Re-validated as the form's input.
  const application = applySchema.parse({ ...input.application, cv, password: undefined });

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
  // The form stored its own copy; the staged one goes either way.
  if (stagingPath) await s.storage.from(STAFF_IMPORT_BUCKET).remove([stagingPath]);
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
