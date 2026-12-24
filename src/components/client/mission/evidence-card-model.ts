/**
 * Wave 5 · "Why this score" evidence card and "Share why" summary (client
 * candidate profile, switch on). Pure helpers, unit-tested.
 *
 * Every line comes from evidence the profile already loads: the verified
 * evidence card bullets (candidate_evidence_client) and the requirement rows
 * built from the approved assessment and its evidence items (reviewer
 * overrides are already folded into those rows as recruiter-verified
 * verdicts). Nothing is paraphrased or invented: a must-have with no quote
 * reads "Not shown in the CV".
 */
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import type { RequirementRow } from "@/lib/client-fit-presentation";
import { resolveRequirementStatus } from "@/lib/client/requirement-status";
import { humanizeSource, renderQuote } from "@/lib/evidence/quote-hygiene";
import { pickQuote } from "./evidence-quote-pick";

export type MustHaveState = "met" | "partial" | "differs" | "not_shown";

export type MustHaveEvidence = {
  id: string;
  requirement: string;
  state: MustHaveState;
  /** The exact passage, cleaned of layout debris only. Null when none can be shown. */
  quote: string | null;
  /** Where the quote was found, in plain words ("CV", "Screening answer"). */
  source: string | null;
  /** A recruiter confirmed it without a quotable passage. */
  recruiterVerified: boolean;
  /**
   * Plain line shown when there is no quote and no recruiter confirmation, so
   * a verdict never sits there unexplained. Never a paraphrase of the CV.
   */
  note: string | null;
};

/** Shown under a verdict the record holds no quotable sentence for. */
export const NO_PASSAGE_NOTE = "No single passage in the CV to quote for this.";

export const MUST_HAVE_STATE_LABEL: Record<MustHaveState, string> = {
  met: "Met",
  partial: "Partly met",
  differs: "The CV says otherwise",
  not_shown: "Not shown in the CV",
};

/** Dot tone for each state: small dots, never coloured panels. */
export const MUST_HAVE_DOT: Record<MustHaveState, "green" | "amber" | "neutral"> = {
  met: "green",
  partial: "amber",
  differs: "neutral",
  not_shown: "neutral",
};

export const EVIDENCE_CARD_COLLAPSED = 4;

type CardInput = Pick<ClientCandidateDTO, "requirement_rows"> & {
  evidence_card?: ClientCandidateDTO["evidence_card"] | null;
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** "CV · characters 134–299" → "CV"; unknown or missing → null. */
export function plainSource(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const human = humanizeSource(raw);
  if (!human || human === "Direct observation") return null;
  const head = human.split(" · ")[0].trim();
  if (/curriculum vitae|resume|^cv$/i.test(head)) return "CV";
  if (/screening|application/i.test(head)) return "Screening answer";
  return head || null;
}

/** Sort weight: strongest evidence first. */
function rank(m: MustHaveEvidence): number {
  const base = { met: 0, partial: 2, differs: 4, not_shown: 6 }[m.state];
  return base + (m.quote ? 0 : 1);
}

/**
 * One line per must-have (preferred requirements only when the role lists no
 * must-haves), strongest evidence first: met with a quote, met, partly met
 * with a quote, partly met, the CV says otherwise, not shown. Ties keep the
 * role's own order.
 */
export function mustHaveEvidence(c: CardInput): MustHaveEvidence[] {
  const rows = (c.requirement_rows ?? []).filter(
    (r) => resolveRequirementStatus(r) !== "not_applicable",
  );
  const must = rows.filter((r) => r.importance === "must_have");
  const pick = must.length > 0 ? must : rows;

  const verified = new Map<string, { quote: string; source: string | null }>();
  for (const b of c.evidence_card?.bullets ?? []) {
    const quote = renderQuote(b.claim);
    const key = norm(b.requirement ?? "");
    if (quote && key && !verified.has(key)) verified.set(key, { quote, source: (b.where ?? "").split(" · ")[0].trim() || null });
  }

  // Every passage in the record, per requirement, so a requirement can cite a
  // sentence another requirement carries only when it names its own subject.
  const allRows = c.requirement_rows ?? [];
  const othersFor = (id: string) => allRows.filter((o) => o.id !== id).flatMap((o) => o.evidence ?? []);

  const out = pick.map((r, i): MustHaveEvidence & { _i: number } => {
    const status = resolveRequirementStatus(r);
    const base = { id: r.id, requirement: r.label, recruiterVerified: false, note: null, _i: i };
    if (status === "met" || status === "partial") {
      // Matched by requirement label, never by position (wave 5 live QA).
      const q =
        verified.get(norm(r.label)) ??
        pickQuote({ label: r.label, own: r.evidence ?? [], others: othersFor(r.id), mode: "support", sourceOf: plainSource });
      const recruiterVerified = r.recruiter_verified === true;
      return {
        ...base,
        state: status,
        quote: q?.quote ?? null,
        source: q?.source ?? null,
        recruiterVerified,
        note: q || recruiterVerified ? null : NO_PASSAGE_NOTE,
      };
    }
    if (status === "contradicted") {
      const q = pickQuote({
        label: r.label,
        own: r.evidence ?? [],
        contradictions: r.contradictions ?? [],
        others: othersFor(r.id),
        mode: "contradict",
        sourceOf: plainSource,
      });
      return { ...base, state: "differs", quote: q?.quote ?? null, source: q?.source ?? null, note: q ? null : NO_PASSAGE_NOTE };
    }
    return { ...base, state: "not_shown", quote: null, source: null };
  });

  return out
    .sort((a, b) => rank(a) - rank(b) || a._i - b._i)
    .map(({ _i, ...m }) => m);
}

/** "3 of 5 must-haves met, 1 partly" — counts only, from the same lines. */
export function mustHaveTally(items: readonly MustHaveEvidence[]): string | null {
  if (items.length === 0) return null;
  const met = items.filter((m) => m.state === "met").length;
  const partial = items.filter((m) => m.state === "partial").length;
  const noun = items.length === 1 ? "must-have" : "must-haves";
  const tail = partial > 0 ? `, ${partial} partly` : "";
  return `${met} of ${items.length} ${noun} met${tail}`;
}

/** Collapsed to the top N with "Show all N". */
export function visibleEvidence<T>(items: readonly T[], expanded: boolean, limit = EVIDENCE_CARD_COLLAPSED): {
  shown: T[];
  hidden: number;
} {
  if (expanded || items.length <= limit) return { shown: [...items], hidden: 0 };
  return { shown: items.slice(0, limit), hidden: items.length - limit };
}

/**
 * Plain-text summary for "Share why": name, role, score and band, the top
 * evidence quotes and a link to the profile for workspace members. Nothing
 * is sent anywhere; the reader pastes it where they like.
 */
export function shareWhySummary(input: {
  name: string;
  role: string | null;
  score: number | null;
  band: string | null;
  assessed: boolean;
  unicorn: boolean;
  items: readonly MustHaveEvidence[];
  profileUrl: string | null;
  maxQuotes?: number;
}): string {
  const lines: string[] = [];
  lines.push(input.role ? `${input.name} for ${input.role}` : input.name);
  if (!input.assessed) {
    lines.push("Assessment still in review.");
  } else {
    const parts: string[] = [];
    if (typeof input.score === "number" && Number.isFinite(input.score)) {
      parts.push(`Fit score ${Math.round(input.score)} out of 100`);
    }
    if (input.band) parts.push(input.band);
    if (parts.length > 0) lines.push(parts.join(" · ") + (input.unicorn ? " 🦄" : ""));
    const tally = mustHaveTally(input.items);
    if (tally) lines.push(tally);
  }

  if (input.assessed && input.items.length > 0) {
    const max = input.maxQuotes ?? 3;
    const quoted = input.items.filter((m) => m.quote && (m.state === "met" || m.state === "partial")).slice(0, max);
    // A recruiter's call has no quote but counts in the tally above, so it
    // is listed too; and a must-have the CV contradicts is never left out of
    // a summary that is shared (wave 5 QA).
    const confirmed = input.items.filter(
      (m) => !m.quote && m.recruiterVerified && (m.state === "met" || m.state === "partial"),
    );
    const differs = input.items.filter((m) => m.state === "differs");
    const missing = input.items.filter((m) => m.state === "not_shown");
    if (quoted.length > 0 || confirmed.length > 0) {
      lines.push("", "Why:");
      for (const m of quoted) {
        const state = m.state === "partial" ? " (partly)" : "";
        lines.push(`- ${m.requirement}${state}: “${m.quote}”${m.source ? ` (${m.source})` : ""}`);
      }
      for (const m of confirmed) {
        const state = m.state === "partial" ? " (partly)" : "";
        lines.push(`- ${m.requirement}${state}: confirmed by our recruiter`);
      }
    }
    if (differs.length > 0) {
      lines.push("", `The CV says otherwise: ${differs.map((m) => m.requirement).join(", ")}`);
    }
    if (missing.length > 0) {
      lines.push("", `Not shown in the CV: ${missing.map((m) => m.requirement).join(", ")}`);
    }
  }

  if (input.profileUrl) {
    lines.push("", `Full profile (for workspace members): ${input.profileUrl}`);
  }
  return lines.join("\n");
}
