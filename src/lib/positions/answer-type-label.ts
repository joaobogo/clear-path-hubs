/**
 * Screening question answer types in words, for anything a client reads. The
 * role brief printed the stored type ("boolean", "single_choice"); a client
 * should read "Yes / No" (test report 18 Dec).
 */
const ANSWER_TYPE_LABELS: Readonly<Record<string, string>> = {
  boolean: "Yes / No",
  number: "Number",
  text: "Short answer",
  long_text: "Long answer",
  single_choice: "Pick one",
  multi_choice: "Pick any",
  date: "Date",
  file: "File upload",
};

/** "boolean" → "Yes / No"; anything unknown reads "Answer", never a raw code. */
export function answerTypeLabel(type: unknown): string {
  const k = String(type ?? "").trim().toLowerCase();
  if (!k) return "Answer";
  return ANSWER_TYPE_LABELS[k] ?? "Answer";
}
