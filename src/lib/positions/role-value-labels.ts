/**
 * The role's practical values in words, for the role brief ("The role and
 * practicalities") and the "Read from your job description" summary.
 *
 * The role brief printed the stored values as they are: "senior",
 * "full_time", "remote", and the salary as "EUR 65000–80000" (QA 18 Dec,
 * finding 5). Nothing here is new vocabulary: the employment and work-model
 * words are the ones the job-description summary already used (moved here so
 * both read one map), seniority goes through the role editor's own picker
 * (normalizeSeniority), and the salary through the intake review's range
 * formatter. Anything unknown falls back to formatEnumLabel, never a raw token.
 *
 * Pure: safe on both sides.
 */
import { formatEnumLabel } from "@/lib/human-labels";
import { formatCompensationRange } from "@/lib/intake-review";
import { normalizeSeniority } from "@/lib/position-seniority";

/** Employment type and work model, as the role editor's summary words them. */
export const ROLE_VALUE_WORDS: Readonly<Record<string, string>> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  temporary: "Temporary",
  internship: "Internship",
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
  on_site: "On-site",
};

function key(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

/** "full_time" → "Full-time", "remote" → "Remote", "onsite" → "On-site". */
export function roleValueLabel(value: unknown): string {
  if (value === null || value === undefined) return "";
  const raw = String(value).trim();
  if (!raw) return "";
  return ROLE_VALUE_WORDS[key(raw)] ?? formatEnumLabel(raw);
}

/** "senior" → "Senior", "executive" → "C-Level"; the editor's own options. */
export function seniorityLabel(value: unknown): string {
  if (value === null || value === undefined) return "";
  const raw = String(value).trim();
  if (!raw) return "";
  return normalizeSeniority(raw) || formatEnumLabel(raw);
}

/**
 * "EUR 65,000–80,000"; one end alone reads "From EUR 65,000" / "Up to EUR
 * 80,000". Empty when neither end is a positive number.
 */
export function salaryRangeLabel(
  currency: unknown,
  min: unknown,
  max: unknown,
  periodLabel = "",
): string {
  const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));
  return formatCompensationRange({
    currency: str(currency).toUpperCase(),
    min: str(min),
    max: str(max),
    periodLabel,
  });
}
