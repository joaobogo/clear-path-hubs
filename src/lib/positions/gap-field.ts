/**
 * The control a checklist item's "Fix" puts the cursor in (test report
 * 18 Dec, item 4): the data-field the role editor gives that control. Items
 * without one open their step only. Pure.
 */
const GAP_FIELD: Readonly<Record<string, string>> = {
  title: "title",
  must_haves: "must_have_skills",
  must_haves_depth: "must_have_skills",
  must_haves_from_jd: "must_have_skills",
  seniority: "seniority",
  employment_type: "employment_type",
  headcount: "headcount",
  locations: "location",
  start_date: "target_start_date",
  nice_to_have: "nice_to_have_skills",
};

/** The data-field of a screening question's "Must-have it tests" box. */
export const screeningMustHaveField = (i: number) => `screening-must-have-${i}`;
/** The data-field of a screening question's "Why we ask" box. */
export const screeningWhyField = (i: number) => `screening-why-${i}`;

export function gapFocusField(
  gapId: string,
  questions: readonly { must_have?: string | null; why_asked?: string | null }[] = [],
): string | null {
  if (gapId === "screening_mapping") {
    const i = questions.findIndex((q) => !String(q?.must_have ?? "").trim() || !String(q?.why_asked ?? "").trim());
    if (i < 0) return null;
    return String(questions[i]?.must_have ?? "").trim() ? screeningWhyField(i) : screeningMustHaveField(i);
  }
  return GAP_FIELD[gapId] ?? null;
}
