/**
 * Who a share link carries, named (QA L6: "10 candidates selected" with no
 * names left the client guessing). Compact: the first `max` names, then
 * "+N more".
 */
export function shareNamesSummary(
  names: ReadonlyArray<string | null | undefined>,
  max = 10,
): { shown: string[]; more: number } {
  const clean = names.map((n) => (typeof n === "string" ? n.trim() : "")).filter(Boolean);
  const cap = Math.max(1, Math.floor(max));
  return { shown: clean.slice(0, cap), more: Math.max(0, clean.length - cap) };
}
