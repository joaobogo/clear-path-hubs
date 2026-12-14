/**
 * Does a quoted passage mention the thing it is shown as proof of?
 *
 * Display only. The verdict stays as scored; this decides which quote to show
 * under a requirement, so "Fluent written and spoken English" is never
 * illustrated by "LANGUAGES - Portuguese - native.".
 */
const GENERIC = new Set([
  "and",
  "the",
  "with",
  "for",
  "from",
  "into",
  "over",
  "least",
  "plus",
  "years",
  "year",
  "experience",
  "experienced",
  "strong",
  "ability",
  "able",
  "fluent",
  "fluency",
  "written",
  "spoken",
  "knowledge",
  "working",
  "proven",
  "good",
  "excellent",
  "skills",
  "skill",
  "solid",
  "deep",
  "hands",
  "level",
  "professional",
  "track",
  "record",
  "demonstrated",
  "understanding",
  "familiarity",
  "familiar",
  "using",
  "based",
  "role",
  "roles",
  "team",
]);

/** Distinctive words of a requirement, reduced to a 5-letter stem. */
export function requirementStems(label: string): string[] {
  return Array.from(
    new Set(
      label
        .toLowerCase()
        .split(/[^a-z0-9+#]+/)
        .filter((w) => w.length >= 3 && !GENERIC.has(w) && !/^\d+\+?$/.test(w))
        .map((w) => w.slice(0, 5)),
    ),
  );
}

/** True when the quote names at least one distinctive word of the requirement. */
export function quoteSupports(label: string, quote: string | null | undefined): boolean {
  if (!quote) return false;
  const stems = requirementStems(label);
  // Nothing distinctive to look for: no basis to reject the quote.
  if (stems.length === 0) return true;
  const text = quote.toLowerCase();
  return stems.some((s) => text.includes(s));
}
