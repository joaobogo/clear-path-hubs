/**
 * The role's real work arrangement (QA 18 Dec round 3, items 11/13: the
 * header said "Lisbon, Portugal · Remote" for a role whose own description
 * says "Hybrid, 3 days a week in our Lisbon office").
 *
 * The stored work_model wins, except one case: a stored "remote" that the
 * client's own job description plainly contradicts. "remote" is what the
 * brief reader falls back to when it cannot tell (blueprint-engine), so it is
 * the one value that can be a guess. The description is read for one
 * unambiguous word (hybrid, or on-site / onsite / in-office); two of them,
 * or none, leave the stored value alone. Pure.
 */
export type WorkArrangement = "remote" | "hybrid" | "onsite";

const LABEL: Record<WorkArrangement, string> = { remote: "Remote", hybrid: "Hybrid", onsite: "On-site" };

function normalise(v: unknown): WorkArrangement | null {
  const s = String(v ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (s === "remote") return "remote";
  if (s === "hybrid") return "hybrid";
  if (s === "onsite" || s === "on_site" || s === "in_office" || s === "office") return "onsite";
  return null;
}

/** The one arrangement a description names outright, or null. */
export function arrangementInText(text: unknown): WorkArrangement | null {
  const t = String(text ?? "").replace(/<[^>]*>/g, " ");
  if (!t.trim()) return null;
  const hybrid = /\bhybrid\b/i.test(t);
  const onsite = /\bon[\s-]?site\b|\bin[\s-]office\b|\boffice[\s-]based\b/i.test(t);
  if (hybrid && !onsite) return "hybrid";
  if (onsite && !hybrid) return "onsite";
  return null;
}

export function roleWorkArrangement(position: {
  work_model?: unknown;
  description?: unknown;
}): WorkArrangement | null {
  const stored = normalise(position?.work_model);
  const stated = arrangementInText(position?.description);
  if (stored === "remote" && stated) return stated;
  return stored;
}

/** "Remote", "Hybrid", "On-site", or "" when nothing is known. */
export function roleWorkArrangementLabel(position: { work_model?: unknown; description?: unknown }): string {
  const a = roleWorkArrangement(position);
  return a ? LABEL[a] : "";
}
