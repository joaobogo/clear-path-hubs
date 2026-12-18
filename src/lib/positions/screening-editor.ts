/**
 * The role editor's screening questions, in the words a client reads (test
 * report 18 Dec, item 4): the answer types it offers, the "still needs"
 * line, and the rule a "Pick one" question follows. Pure; tested directly.
 */
import { answerTypeLabel } from "@/lib/positions/answer-type-label";

/** The answer types the editor offers, in this order. Stored codes never show. */
export const EDITOR_ANSWER_TYPES = ["boolean", "number", "single_choice", "text"] as const;
export type EditorAnswerType = (typeof EDITOR_ANSWER_TYPES)[number];

/**
 * The choices for one question's answer type. A question saved with another
 * type (a long answer, a date) keeps it: that type is listed too, so opening
 * the editor never changes a question nobody touched.
 */
export function answerTypeChoices(current: unknown): { value: string; label: string }[] {
  const base: string[] = [...EDITOR_ANSWER_TYPES];
  const cur = String(current ?? "").trim().toLowerCase();
  if (cur && !base.includes(cur)) base.push(cur);
  return base.map((value) => ({ value, label: answerTypeLabel(value) }));
}

/**
 * "1 question still needs a must-have and a reason. …" — the line used to
 * read "1 question still need a must-have" (test report 18 Dec, item 4).
 */
export function unmappedQuestionsLine(n: number): string {
  if (n <= 0) return "";
  return n === 1
    ? "1 question still needs a must-have and a reason. The role can't be published until it has them."
    : `${n} questions still need a must-have and a reason. The role can't be published until they have them.`;
}

/** At least two choices for a "Pick one" question. */
export const MIN_CHOICES = 2;

/** Trimmed, de-duplicated (case-insensitive) choices, at most 10. */
export function cleanChoices(list: readonly unknown[] | null | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list ?? []) {
    const t = String(raw ?? "").trim().slice(0, 120);
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
    if (out.length >= 10) break;
  }
  return out;
}

/** The problem with a question's choices, or null. Only "Pick one" has any. */
export function choicesIssue(q: { answer_type: string; options?: readonly unknown[] | null }): string | null {
  if (q.answer_type !== "single_choice") return null;
  if (!Array.isArray(q.options)) return null;
  return cleanChoices(q.options).length < MIN_CHOICES
    ? "Add at least two choices to each “Pick one” question."
    : null;
}

/**
 * The must-haves a screening question can be linked to: the role's own list,
 * de-duplicated, plus the question's current link when it is no longer on it
 * (kept, never dropped on open). Pure.
 */
export function mustHaveChoices(mustHaves: readonly string[], current?: string | null): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [...mustHaves, String(current ?? "")]) {
    const t = String(raw ?? "").trim();
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
  }
  return out;
}
