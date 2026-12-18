/**
 * Is there enough job description to read? (QA round 3, A4: an empty or
 * one-word description — "Designer" — silently created a draft with nothing
 * read.) Under JD_MIN_WORDS words the New role page says so under the box and
 * offers "Continue without it"; it never creates a role on its own. Pure.
 */
export const JD_MIN_WORDS = 30;

export const JD_TOO_SHORT_MESSAGE =
  "That's too short to read — paste the full description or continue without it.";
export const JD_EMPTY_MESSAGE =
  "There's no job description to read — paste it, or continue without it.";

/** Words in pasted text (markup and punctuation-only tokens ignored). */
export function jdWordCount(text: string | null | undefined): number {
  const plain = String(text ?? "")
    .replace(/<[^>]*>/g, " ")
    .trim();
  if (!plain) return 0;
  return plain.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

export type JdTextState = "file" | "enough" | "short" | "empty";

/** What the description box holds: a file, enough text to read, too little, or nothing. */
export function jdTextState(text: string | null | undefined, hasFile: boolean): JdTextState {
  if (hasFile) return "file";
  const words = jdWordCount(text);
  if (words === 0) return "empty";
  return words >= JD_MIN_WORDS ? "enough" : "short";
}

/** The line under the box for a description that cannot be read, or null. */
export function jdShortMessage(state: JdTextState): string | null {
  if (state === "short") return JD_TOO_SHORT_MESSAGE;
  if (state === "empty") return JD_EMPTY_MESSAGE;
  return null;
}
