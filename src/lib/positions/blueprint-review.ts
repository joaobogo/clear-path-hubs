/**
 * Pure rules for showing a role blueprint for review (QA F-35, F-27).
 *
 * - A blueprint is only worth confirming when it has something to read.
 *   Confirm is never offered for an empty one.
 * - A draft with no job description has nothing to analyse: it shows one next
 *   step ("Add a job description"), never "could not finish analyzing the
 *   document".
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

const nonEmpty = (v: unknown) =>
  (typeof v === "string" && v.trim() !== "") ||
  (typeof v === "number" && Number.isFinite(v)) ||
  (Array.isArray(v) && v.some((x) => (typeof x === "string" ? x.trim() !== "" : x != null)));

/** True when the blueprint carries at least a summary, a role field or a list. */
export function blueprintHasContent(bp: unknown): boolean {
  if (!bp || typeof bp !== "object") return false;
  const b = bp as AnyRow;
  return [
    b.role?.summary,
    b.role?.seniority,
    b.role?.location,
    b.role?.work_model,
    b.candidate_profile?.experience,
    b.candidate_profile?.languages,
    b.geography?.timezone_requirements,
    b.must_have_skills,
    b.nice_to_have_skills,
    b.screening_questions,
    b.responsibilities,
  ].some(nonEmpty);
}

/**
 * The role states a job description: text in the description, an uploaded
 * file, or a recorded source. Unknown (fields not loaded) counts as present,
 * so this never hides a real analysis.
 */
export function hasJobDescription(position: AnyRow): boolean {
  if (!position || !("description" in position)) return true;
  const text = String(position.description ?? "").replace(/<[^>]*>/g, "").trim();
  if (text.length > 0) return true;
  if (String(position.jd_file_name ?? "").trim()) return true;
  const source = String(position.jd_source ?? "").trim();
  return source !== "" && source !== "none";
}

/** Which role-editor step holds each blueprint section, for its Edit link. */
export const BLUEPRINT_SECTION_STEP = {
  role: 1,
  candidate: 2,
  practicalities: 3,
  screening: 4,
} as const;
