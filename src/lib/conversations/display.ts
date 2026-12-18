/**
 * The line under a conversation's title, or null when it would only repeat it.
 *
 * A role thread's subject defaults to the role title and its context label IS
 * the role title, so the Messages list and the thread header printed
 * "Senior Full-Stack Engineer" twice (review 3, 18 Dec 2026). Compared without
 * case, spacing or punctuation differences; a label that adds something (a
 * candidate's name beside the role) is kept.
 */
export function conversationSubtitle(
  subject: string | null | undefined,
  contextLabel: string | null | undefined,
): string | null {
  const label = contextLabel?.trim();
  if (!label) return null;
  const norm = (v: string) =>
    v
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  return subject && norm(subject) === norm(label) ? null : label;
}
