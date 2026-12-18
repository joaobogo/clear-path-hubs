/**
 * Round 3 · candidate evidence (report 18 Dec, items 5 and F "Why a candidate
 * fits"). Pure helpers shared by the Candidates list rows (one "why fit"
 * snippet) and the profile's score hero (up to three quotes and ONE count).
 *
 * Every line comes from data the candidate already carries: the verified
 * evidence card bullets first, then requirement rows that resolve as met or
 * partly met with a quoted passage. Nothing is paraphrased or invented; when
 * no quote exists the hero says so instead of filling the space.
 */
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { getEvidenceCounts } from "@/lib/client/evidence-counts";
import { resolveRequirementStatus } from "@/lib/client/requirement-status";
import { humanizeSource, renderQuote } from "@/lib/evidence/quote-hygiene";

export type EvidenceQuote = {
  id: string;
  requirement: string;
  quote: string;
  source: string | null;
};

type EvidenceInput = Pick<ClientCandidateDTO, "requirement_rows"> & {
  evidence_card?: ClientCandidateDTO["evidence_card"] | null;
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function evidenceQuotes(c: EvidenceInput, limit = 3): EvidenceQuote[] {
  const out: EvidenceQuote[] = [];
  const seen = new Set<string>();
  const push = (q: EvidenceQuote) => {
    const key = norm(q.requirement);
    if (!q.quote || seen.has(key) || out.length >= limit) return;
    seen.add(key);
    out.push(q);
  };
  for (const b of c.evidence_card?.bullets ?? []) {
    const quote = renderQuote(b.claim);
    if (quote) push({ id: `card:${b.id}`, requirement: b.requirement, quote, source: b.where || null });
  }
  const rows = [...(c.requirement_rows ?? [])].sort(
    (a, b) => (a.importance === "must_have" ? 0 : 1) - (b.importance === "must_have" ? 0 : 1),
  );
  for (const status of ["met", "partial"] as const) {
    for (const r of rows) {
      if (resolveRequirementStatus(r) !== status) continue;
      const ev = r.evidence.find((e) => renderQuote(e.snippet));
      if (!ev) continue;
      push({
        id: `req:${r.id}`,
        requirement: r.label,
        quote: renderQuote(ev.snippet),
        source: ev.source ? humanizeSource(ev.source) || null : null,
      });
    }
  }
  return out;
}

/** One line for a list row: "Requirement: “quote”", or the summary, or null. */
export function whyFitSnippet(
  c: EvidenceInput & Pick<ClientCandidateDTO, "summary">,
  max = 140,
): string | null {
  const q = evidenceQuotes(c, 1)[0];
  const raw = q ? `${q.requirement}: “${q.quote}”` : (c.summary ?? "").trim();
  if (!raw) return null;
  return raw.length > max ? `${raw.slice(0, max - 1).trimEnd()}…` : raw;
}

/**
 * The profile's ONE count (report 18 Dec, item 5). The header chip, the hero
 * and the score card used three different counts (quoted rows, weighted
 * points, component shares). Every visible count on the profile now reads
 * this: requirements with quoted evidence (fully or partly) out of the
 * requirements that apply, from getEvidenceCounts, the same resolver the
 * header chip uses.
 */
export function profileEvidenceCount(rows: ClientCandidateDTO["requirement_rows"]): {
  evidenced: number;
  met: number;
  partial: number;
  total: number;
  line: string | null;
} {
  const c = getEvidenceCounts(rows ?? []);
  if (c.total === 0) return { evidenced: 0, met: 0, partial: 0, total: 0, line: null };
  const detail =
    c.partial > 0 && c.met > 0 ? ` (${c.met} fully, ${c.partial} partly)` : c.partial > 0 ? " (partly)" : "";
  return {
    evidenced: c.evidenced,
    met: c.met,
    partial: c.partial,
    total: c.total,
    line: `${c.evidenced} of ${c.total} requirements evidenced${detail}`,
  };
}
