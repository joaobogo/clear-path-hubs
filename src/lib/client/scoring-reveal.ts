/**
 * Screen 7 · Live scoring reveal (build spec section 9A). Pure rules.
 *
 *  - Which candidates: delivered since this user's last visit (the same
 *    `client:lastSeen:<org>` moment the home feed uses), published, not yet
 *    revealed to this user. Nothing else triggers a reveal.
 *  - Plays once: a per-user, per-candidate flag in localStorage, wrapped in
 *    try/catch. If storage fails the screen shows the static final view.
 *  - Steps and times: the candidate's own review_timeline steps that carry a
 *    stored time, plus the application time from source_trace. A step with
 *    no stored time does not appear; no gap is filled.
 *  - Rank: the candidate's place in today's order of that role's list (the
 *    role page sorts by score with sortCandidates).
 */
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { sortCandidates } from "@/lib/client-candidate-list-filter";

export const REVEAL_EYEBROW = "DEEP SEARCH RADAR · NEW SINCE YOUR LAST VISIT";

type Row = Pick<ClientCandidateDTO, "match_id" | "delivered_at"> & {
  published?: boolean;
  position?: { id: string; title: string } | null;
};

export function newSinceLastVisit<T extends Row>(rows: readonly T[], since: number | null, seen: ReadonlySet<string>): T[] {
  if (since == null || !Number.isFinite(since)) return [];
  return rows
    .filter((r) => r.published !== false)
    .filter((r) => {
      const t = r.delivered_at ? Date.parse(r.delivered_at) : NaN;
      return Number.isFinite(t) && t > since;
    })
    .filter((r) => !seen.has(r.match_id))
    .sort((a, b) => Date.parse(a.delivered_at!) - Date.parse(b.delivered_at!));
}

export const seenKey = (userId: string, orgId: string) => `client:revealSeen:${userId}:${orgId}`;

/** The seen set, or null when storage cannot be read (show the static view). */
export function readSeen(storage: Pick<Storage, "getItem"> | null | undefined, key: string): Set<string> | null {
  try {
    if (!storage) return null;
    const raw = storage.getItem(key);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return null;
  }
}

export function markSeen(storage: Pick<Storage, "getItem" | "setItem"> | null | undefined, key: string, matchId: string): boolean {
  try {
    if (!storage) return false;
    const set = readSeen(storage, key) ?? new Set<string>();
    set.add(matchId);
    // Keep the newest 500 so the entry never grows without bound.
    storage.setItem(key, JSON.stringify([...set].slice(-500)));
    return true;
  } catch {
    return false;
  }
}

export type RevealStep = { key: string; label: string; at: string };

const STEP_LABEL: Record<string, string> = {
  parsed: "Read the CV and screening answers",
  scored: "Checked every must-have and scored the fit",
  reviewed: "A senior recruiter reviewed the assessment",
  published: "Shared with you",
};

export function revealSteps(c: Pick<ClientCandidateDTO, "source_trace" | "review_timeline">): RevealStep[] {
  const out: RevealStep[] = [];
  const applied = c.source_trace?.applied_at ?? null;
  if (applied) {
    const ch = c.source_trace?.source_label?.trim();
    out.push({ key: "received", label: ch ? `Candidate received · ${ch}` : "Candidate received", at: applied });
  }
  for (const s of c.review_timeline?.steps ?? []) {
    if (s.status !== "done" || !s.at) continue;
    out.push({ key: s.key, label: STEP_LABEL[s.key] ?? s.label, at: s.at });
  }
  return out;
}

/** 1-based place in the role's list, ordered as the role page orders it. */
export function rankInRole(all: readonly ClientCandidateDTO[], c: ClientCandidateDTO): number | null {
  const roleId = c.position?.id;
  if (!roleId) return null;
  const ordered = sortCandidates(all.filter((r) => r.position?.id === roleId) as ClientCandidateDTO[], "score");
  const i = ordered.findIndex((r) => r.match_id === c.match_id);
  return i < 0 ? null : i + 1;
}

/** Score ring geometry: r 100, stroke 16 (spec 9A). */
export const RING_R = 100;
export const RING_C = 2 * Math.PI * RING_R;
export function ringOffset(score: number | null): number {
  const s = typeof score === "number" && Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 0;
  return RING_C * (1 - s / 100);
}

/** "A new strong fit for your role." — band wording from fit_label. */
export function revealHeadline(fitLabel: string | null | undefined, finished: boolean): string {
  if (!finished) return "Deep Search Radar is scoring a new candidate…";
  switch (fitLabel) {
    case "strong_fit":
      return "A new strong fit for your role.";
    case "worth_considering":
      return "A new candidate worth considering for your role.";
    default:
      return "A new candidate for your role.";
  }
}
