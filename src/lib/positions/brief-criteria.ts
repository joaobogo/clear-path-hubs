/**
 * One source of truth for must-haves (test report 18 Dec). The role brief
 * listed the analysis's own skills (blueprint.must_have_skills: "Python,
 * FastAPI, Terraform…") while the role editor held the role's requirements
 * (the job description's lines), so a client could not tell which list the
 * agents use.
 *
 * Scoring reads the role's requirements: positions.requirements (must-haves)
 * and positions.preferred_requirements (nice-to-haves) — offline-rescore
 * requirementsOf, freshness-reconcile and the client fit view. The analysis
 * only fills those when they are empty (blueprint-pipeline applyBlueprint).
 * So the brief shows the same lists the editor shows and saves, read by the
 * editor's own reader (positionToEditForm): the stored requirements first,
 * the analysis's list only for a role that has none yet.
 *
 * Pure.
 */
import { positionToEditForm, type PositionEditInitial } from "@/lib/positions/role-form";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

/** The role as the editor reads it; an empty form when the row can't be read. */
export function briefRoleLists(position: AnyRow): PositionEditInitial | Record<string, unknown> {
  if (!position || typeof position !== "object") return {};
  try {
    return positionToEditForm(position);
  } catch {
    return {};
  }
}

const labels = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : [];

/** The must-haves and nice-to-haves the brief shows: the ones candidates are scored on. */
export function briefCriteria(position: AnyRow): { mustHaves: string[]; niceToHaves: string[] } {
  const form = briefRoleLists(position) as Partial<PositionEditInitial>;
  return {
    mustHaves: labels(form.must_have_skills),
    niceToHaves: labels(form.nice_to_have_skills),
  };
}
