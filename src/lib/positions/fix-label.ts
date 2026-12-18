/**
 * "Fix at least one must-have requirement", not "Fix At least one…" (QA L4).
 * The gap label is a sentence-case heading on its own; after "Fix" its first
 * letter is lower case, unless the first word is an acronym ("JD", "CV").
 */
export function fixActionLabel(label: string): string {
  const t = label.trim();
  if (!t) return "Fix this";
  const first = t.split(/\s+/)[0];
  const acronym = first.length > 1 && first === first.toUpperCase() && /[A-Z]/.test(first);
  return `Fix ${acronym ? t : t.charAt(0).toLowerCase() + t.slice(1)}`;
}
