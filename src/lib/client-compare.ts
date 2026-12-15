import { PIPELINE_STAGE_DISPLAY } from "@/lib/client/stage-display";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import type { RequirementRow } from "@/lib/client-fit-presentation";
import { getEvidenceCounts, MUST_HAVE_MEASURE_LABELS } from "./client/evidence-counts";
import { resolveRequirementStatus } from "./client/requirement-status";
import { laneFor } from "./client-pipeline-lane";
import { sortCandidates } from "./client-candidate-list-filter";

export const COMPARE_MIN = 2;
export const COMPARE_MAX = 4;

/** Client-facing status vocabulary: met / partially met / not evidenced. */
export type CompareStatus = "met" | "partial" | "unknown" | "contradicted" | "not_applicable";

export type CompareCell = {
  match_id: string;
  status: CompareStatus;
  /** Evidence snippet revealed on hover — never a score or engine internal. */
  evidence: string | null;
  source: string | null;
  /** True when the evidence is a verbatim quote from this candidate's record. */
  verbatim?: boolean;
};

export type CompareMatrixRow = {
  key: string;
  label: string;
  importance: RequirementRow["importance"];
  cells: CompareCell[];
  /** True when every candidate lands on the same status. */
  uniform: boolean;
};

function toStatus(row: RequirementRow | undefined): CompareStatus {
  if (!row) return "unknown";
  // One canonical status per requirement — the same one the profile renders.
  const s = resolveRequirementStatus(row);
  if (s === "met") return "met";
  if (s === "partial") return "partial";
  if (s === "contradicted") return "contradicted";
  if (s === "not_applicable") return "not_applicable";
  return "unknown";
}

export const STATUS_LABEL: Record<CompareStatus, string> = {
  met: "Met",
  partial: "Partially met",
  unknown: "Not evidenced",
  contradicted: "Contradicted",
  not_applicable: "Not applicable",
};

/**
 * Requirement grid across 2–4 candidates on the same role.
 * Must-haves first, then preferred, alphabetical inside each group.
 */
export function buildCompareMatrix(candidates: ClientCandidateDTO[]): CompareMatrixRow[] {
  const order = new Map<string, { label: string; importance: RequirementRow["importance"] }>();
  for (const c of candidates) {
    for (const r of c.requirement_rows) {
      const key = `${r.importance}:${r.label.toLowerCase().trim()}`;
      if (!order.has(key)) order.set(key, { label: r.label.trim(), importance: r.importance });
    }
  }

  const rows: CompareMatrixRow[] = Array.from(order.entries()).map(([key, meta]) => {
    const cells: CompareCell[] = candidates.map((c) => {
      const row = c.requirement_rows.find(
        (x) =>
          x.importance === meta.importance &&
          x.label.toLowerCase().trim() === meta.label.toLowerCase(),
      );

      // The cell status must follow the evidence the cell actually shows.
      const quoted = row?.evidence.find((e) => (e.snippet ?? "").trim().length > 0) ?? null;
      const related =
        quoted == null
          ? ((row?.context ?? []).find((e) => (e.snippet ?? "").trim().length > 0) ?? null)
          : null;
      const shown = quoted ?? related;
      let status = toStatus(row);
      // Never print a passage next to "Not evidenced": a quoted passage is at
      // least partly met, and a weaker related passage is partly met too.
      if (shown && status === "unknown") status = "partial";

      return {
        match_id: c.match_id,
        status,
        evidence: shown ? shown.snippet.trim() : null,
        source: shown?.source ?? null,
        verbatim: !!quoted,
      };
    });

    return {
      key,
      label: meta.label,
      importance: meta.importance,
      cells,
      uniform: cells.every((x) => x.status === cells[0].status),
    };
  });

  rows.sort((a, b) => {
    if (a.importance !== b.importance) return a.importance === "must_have" ? -1 : 1;
    return a.label.localeCompare(b.label);
  });
  return rows;
}

export type RubricGuard = {
  /** Rubric identity per candidate: blueprint + engine version. */
  versions: string[];
  mismatched: boolean;
  warning: string | null;
  /**
   * What differs, in plain words: who was assessed against which version, and
   * the requirements that appear in one version but not the other. Null when
   * the versions match.
   */
  detail: string[] | null;
};

const PARTLY_LABEL: Partial<Record<CompareStatus, string>> = {
  // The same phrases the scorer writes, so humanizeConcernSentence renders
  // them in the wording the profile uses.
  partial: "Only partial evidence for required",
  unknown: "No evidence of required",
  contradicted: "Contradicting evidence for required",
};

/**
 * Concerns as the Compare view shows them: the recruiter's flagged concerns,
 * then every requirement the grid above marks as not fully met for this
 * candidate. "None flagged" beside two partly-met requirements read as a
 * contradiction (re-test, Dec 2026).
 */
export function compareConcerns(
  candidate: ClientCandidateDTO,
  matrix: CompareMatrixRow[],
): string[] {
  const out = [...(candidate.concerns ?? [])];
  const known = out.join(" ").toLowerCase();
  for (const row of matrix) {
    const cell = row.cells.find((c) => c.match_id === candidate.match_id);
    const prefix = cell ? PARTLY_LABEL[cell.status] : undefined;
    if (!prefix) continue;
    if (known.includes(row.label.toLowerCase())) continue;
    const label = row.importance === "must_have" ? row.label : `${row.label} (preferred)`;
    out.push(`${prefix}: ${label}`);
  }
  return out;
}

export function rubricVersion(c: ClientCandidateDTO): string {
  const blueprint = c.evaluation.blueprint_version?.trim() || "unversioned";
  const engine = c.evaluation.engine_version?.trim() || "unversioned";
  return `${blueprint} · ${engine}`;
}

/**
 * Comparing candidates assessed against different rubric versions can mean the
 * same requirement label was judged with different criteria. We still render
 * the grid, but say so explicitly.
 */
export function rubricGuard(candidates: ClientCandidateDTO[]): RubricGuard {
  const versions = Array.from(new Set(candidates.map(rubricVersion)));
  const mismatched = versions.length > 1;
  let detail: string[] | null = null;
  if (mismatched) {
    detail = [];
    const groups = versions.map((v) => candidates.filter((c) => rubricVersion(c) === v));
    const names = (cs: ClientCandidateDTO[]) =>
      cs.map((c) => c.candidate.display_name || "This candidate").join(", ");
    groups.forEach((g, i) => {
      detail!.push(`Version ${i + 1}: ${names(g)}`);
    });
    const labelsOf = (cs: ClientCandidateDTO[]) =>
      new Set(cs.flatMap((c) => c.requirement_rows.map((r) => r.label.trim())));
    const sets = groups.map(labelsOf);
    const all = new Set(sets.flatMap((set) => [...set]));
    const differing = [...all].filter((l) => !sets.every((set) => set.has(l)));
    if (differing.length > 0) {
      const shown = differing.slice(0, 4).join("; ");
      const more = differing.length > 4 ? ` and ${differing.length - 4} more` : "";
      detail.push(`Assessed for some candidates only: ${shown}${more}`);
    } else {
      detail.push("The requirements are the same; how they were weighed was updated.");
    }
  }
  return {
    versions,
    mismatched,
    detail,
    warning: mismatched
      ? "These candidates were assessed against different versions of this role's requirements, so the same requirement may have been judged differently. Compare the evidence in each cell rather than the pattern of ticks."
      : null,
  };
}

export type CompareEligibility = {
  ok: boolean;
  reason: string | null;
};

/** 2–4 candidates, single position. Anything else is refused with a reason. */
export function compareEligibility(candidates: ClientCandidateDTO[]): CompareEligibility {
  if (candidates.length < COMPARE_MIN) {
    return { ok: false, reason: `Select at least ${COMPARE_MIN} candidates to compare` };
  }
  if (candidates.length > COMPARE_MAX) {
    return { ok: false, reason: `Compare up to ${COMPARE_MAX} candidates at a time` };
  }
  const positions = new Set(candidates.map((c) => c.position?.id ?? "none"));
  if (positions.size > 1) {
    return { ok: false, reason: "Select candidates from the same position to compare" };
  }
  return { ok: true, reason: null };
}

/**
 * Default comparison set: the shortlist-ready candidates for the largest
 * single position, capped at COMPARE_MAX and ordered as delivered.
 */
export function defaultCompareSelection(candidates: ClientCandidateDTO[]): string[] {
  const eligible = candidates.filter(
    (c) => c.stage === "shortlisted" || c.stage === "delivered" || c.stage === "interview_process",
  );
  const byPosition = new Map<string, ClientCandidateDTO[]>();
  for (const c of eligible) {
    const key = c.position?.id ?? "none";
    byPosition.set(key, [...(byPosition.get(key) ?? []), c]);
  }
  let best: ClientCandidateDTO[] = [];
  for (const group of byPosition.values()) {
    const shortlisted = group.filter((c) => c.stage === "shortlisted");
    const pool = shortlisted.length >= COMPARE_MIN ? shortlisted : group;
    if (pool.length > best.length) best = pool;
  }
  if (best.length < COMPARE_MIN) return [];
  return best.slice(0, COMPARE_MAX).map((c) => c.match_id);
}

/** Lanes where a comparison still helps a decision. */
const COMPARABLE_LANES = new Set(["delivered", "shortlisted", "interview_process", "offer"]);

/**
 * The role page's pre-selection: the best-scored candidates still in play on
 * one role, best first, capped at `limit`. Fewer than COMPARE_MIN means there
 * is nothing to compare, so nothing is pre-selected.
 */
export function topCompareSelection(rows: ClientCandidateDTO[], limit = 3): string[] {
  const active = rows.filter((c) => COMPARABLE_LANES.has(laneFor(c) ?? ""));
  const picked = sortCandidates(active, "score").slice(0, Math.min(limit, COMPARE_MAX));
  return picked.length >= COMPARE_MIN ? picked.map((c) => c.match_id) : [];
}

// ─── Role-page side-by-side compare (max three columns) ─────────────────────
//
// Deliberately narrower than CompareSheet: same fields for every candidate,
// no ranking, no recommended winner, no score. Rows where all candidates read
// identically are grouped so the differences are what the client reads first.

export const ROLE_COMPARE_MIN = 2;
export const ROLE_COMPARE_MAX = 3;

export type RoleCompareRow = {
  key: string;
  label: string;
  /** One entry per candidate, in the same order as the input. */
  values: Array<{ matchId: string; lines: string[] }>;
  /** True when every candidate reads identically. */
  same: boolean;
};

export type RoleComparison = {
  columns: Array<{ matchId: string; name: string; subtitle: string | null }>;
  /** Rows that differ between candidates — shown first. */
  differing: RoleCompareRow[];
  /** Rows identical across candidates — collapsed under "Same for all". */
  identical: RoleCompareRow[];
};

const ROLE_STAGE_LABELS: Record<string, string> = {
  delivered: PIPELINE_STAGE_DISPLAY.delivered,
  shortlisted: PIPELINE_STAGE_DISPLAY.shortlisted,
  interview_process: PIPELINE_STAGE_DISPLAY.interview_process,
  offer: PIPELINE_STAGE_DISPLAY.offer,
  hired: PIPELINE_STAGE_DISPLAY.hired,
  not_moving_forward: PIPELINE_STAGE_DISPLAY.not_moving_forward,
};

function txt(v: unknown): string {
  return String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function roleStageLabel(stage: string): string {
  const s = txt(stage).toLowerCase();
  return ROLE_STAGE_LABELS[s] ?? (s ? s.replace(/_/g, " ") : "In progress");
}

function mustHaveLabels(c: ClientCandidateDTO, met: boolean): string[] {
  return c.requirement_rows
    .filter((r) => r.importance === "must_have")
    .filter((r) =>
      met
        ? r.status === "met" || r.status === "partial"
        : r.status !== "met" && r.status !== "partial",
    )
    .map((r) => (met && r.status === "partial" ? `${txt(r.label)} (partly)` : txt(r.label)))
    .filter(Boolean);
}

function relevantExperienceLines(c: ClientCandidateDTO): string[] {
  const lines: string[] = [];
  const years = c.candidate.years_experience;
  if (years != null && Number.isFinite(years)) lines.push(`${years} years total experience`);
  for (const e of c.experience.slice(0, 3)) {
    const head = [txt(e.title), txt(e.company)].filter(Boolean).join(" · ");
    const period = txt(e.period);
    if (head) lines.push(period ? `${head} (${period})` : head);
  }
  return lines;
}

function fingerprint(lines: string[]): string {
  return lines.map((l) => l.toLowerCase()).join("|");
}

/**
 * Build the role-page comparison for two or three candidates. Extra
 * candidates beyond ROLE_COMPARE_MAX are dropped rather than ranked.
 */
export function buildRoleComparison(input: ClientCandidateDTO[]): RoleComparison {
  const candidates = input.slice(0, ROLE_COMPARE_MAX);

  const defs: Array<{ key: string; label: string; get: (c: ClientCandidateDTO) => string[] }> = [
    {
      key: "must_met",
      label: MUST_HAVE_MEASURE_LABELS.fully_met,
      get: (c) => {
        const counts = getEvidenceCounts(c.requirement_rows);
        const labels = c.requirement_rows
          .filter((r) => r.importance === "must_have" && r.status === "met")
          .map((r) => r.label);
        return labels.length ? labels : [`${counts.must_met} of ${counts.must_total} fully met`];
      },
    },
    {
      key: "experience",
      label: "Relevant experience",
      get: (c) => {
        const v = relevantExperienceLines(c);
        return v.length ? v : ["Not provided"];
      },
    },
    {
      key: "availability",
      label: "Availability",
      get: (c) => [txt(c.candidate.availability) || "Not provided"],
    },
    {
      key: "location",
      label: "Location",
      get: (c) => [txt(c.candidate.location) || "Not provided"],
    },
    {
      key: "work_auth",
      label: "Work authorisation",
      get: (c) => [txt(c.work_authorization) || "Not provided"],
    },
    {
      key: "stage",
      label: "Current stage",
      get: (c) => [roleStageLabel(c.stage)],
    },
  ];

  const rows: RoleCompareRow[] = defs.map((def) => {
    const values = candidates.map((c) => ({ matchId: c.match_id, lines: def.get(c) }));
    const first = values.length > 0 ? fingerprint(values[0].lines) : "";
    const same = values.length > 1 && values.every((v) => fingerprint(v.lines) === first);
    return { key: def.key, label: def.label, values, same };
  });

  return {
    columns: candidates.map((c) => ({
      matchId: c.match_id,
      name: c.candidate.display_name,
      subtitle:
        [txt(c.candidate.current_role), txt(c.candidate.current_company)]
          .filter(Boolean)
          .join(" · ") ||
        txt(c.candidate.headline) ||
        null,
    })),
    differing: rows.filter((r) => !r.same),
    identical: rows.filter((r) => r.same),
  };
}

/** Why Compare is disabled, or null when the selection is valid. */
export function roleCompareDisabledReason(count: number): string | null {
  if (count < ROLE_COMPARE_MIN) return "Select at least two candidates to compare";
  if (count > ROLE_COMPARE_MAX) return "Compare up to three candidates at a time";
  return null;
}
