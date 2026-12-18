// What the role editor loaded, and whether it is safe to show and to save.
// Pure module: the edit route's loader and the editor share these rules.
//
// QA (Review 3, finding 2): after Undo / Restore, "Edit role" opened the draft
// with every field empty, saving would have wiped the brief, and archiving
// asked about "unsaved changes". The form's fields were seeded once, from the
// first role object the editor received, while "unsaved changes" was measured
// against whatever object it held later. When the first one was not the full
// saved role (a cached entry that was not the editor's own payload), the form
// showed nothing and still looked edited. These helpers make the loader refuse
// such an object and let the editor follow a reloaded role.

/** The fields every editor payload carries (getPositionForEdit). */
const REQUIRED_TEXT = ["id", "organization_id", "title", "description", "status"] as const;
const REQUIRED_LISTS = ["must_have_skills", "screening_questions"] as const;

/**
 * True when `value` is the editor's full payload for a role: its id, its
 * title and the form fields, not a status-only or list-row copy of it.
 * When `positionId` is given the payload must be for that role.
 */
export function isCompleteEditPayload(value: unknown, positionId?: string): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  for (const k of REQUIRED_TEXT) if (typeof v[k] !== "string") return false;
  for (const k of REQUIRED_LISTS) if (!Array.isArray(v[k])) return false;
  if (!String(v.id).trim()) return false;
  if (positionId && v.id !== positionId) return false;
  return true;
}

export const INCOMPLETE_ROLE_SAVE_MESSAGE =
  "This role didn't load completely, so nothing was saved. Reload the page and try again.";

/**
 * The save / submit guard: never send a form whose loaded role is missing its
 * id or title field, or whose id is not the role that was loaded. A save from such a
 * form would overwrite the saved brief with empty fields.
 */
export function canSaveLoadedRole(
  loaded: { id?: unknown; title?: unknown } | null | undefined,
  formId: unknown,
): boolean {
  if (!loaded) return false;
  const id = typeof loaded.id === "string" ? loaded.id.trim() : "";
  // The title must be there as loaded; it may be blank on a role started
  // from a job description, where the form fills it in.
  return !!id && typeof loaded.title === "string" && formId === loaded.id;
}

/**
 * The form to show once the editor receives a newly loaded role (the route
 * reloaded, for instance after Restore). A form nobody has touched follows the
 * new role, so it is never left showing one object while being compared with
 * another; a form with edits keeps them (the browser copy still holds them).
 */
export function formAfterReload<S>({
  form,
  previousBaseline,
  nextBaseline,
}: {
  form: S;
  previousBaseline: S;
  nextBaseline: S;
}): S {
  return JSON.stringify(form) === JSON.stringify(previousBaseline) ? nextBaseline : form;
}
