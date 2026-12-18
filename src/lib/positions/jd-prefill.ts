/**
 * "Paste the job description, we fill the role." The signed-in New role page
 * reads the description with the same reader the public intake uses, creates
 * the draft, and hands what was read to the role wizard, which opens on its
 * last step with everything laid out to check. Nobody types what the
 * description already says.
 *
 * Pure: the mapping and the merge are tested directly. The hand-over between
 * the two pages is sessionStorage, keyed by the new role's id, read once.
 *
 * Rules:
 *  - A value the client typed on the New role page wins over the reader.
 *  - A prefill only ever fills EMPTY fields of the role; it never overwrites.
 *  - Unknown values (a seniority the editor has no option for, a salary with
 *    only one end) are dropped rather than guessed.
 */
import type { JdBlueprint, BlueprintRequirement } from "@/lib/jd-blueprint";
import type { PositionEditInitial } from "@/lib/positions/role-form";
import { readObviousFacts } from "@/lib/positions/jd-obvious-facts";
import { quickReadJd } from "@/lib/jd-quick-read";

export type JdPrefill = {
  title?: string;
  /**
   * The title the description itself carries, kept when a typed title won
   * over it (withTypedBasics), so the wizard can offer it instead of dropping
   * it. Never written to the role on its own (it is not a role field).
   */
  read_title?: string;
  description?: string;
  location?: string;
  work_model?: PositionEditInitial["work_model"];
  /** Days a week in the office, for a hybrid role ("Hybrid, 3 days a week"). */
  onsite_days?: number;
  employment_type?: PositionEditInitial["employment_type"];
  seniority?: string;
  department?: string;
  budget_min?: string;
  budget_max?: string;
  currency?: string;
  budget_period?: string;
  target_start_date?: string;
  must_have_skills?: string[];
  nice_to_have_skills?: string[];
  trainable_skills?: string[];
};

/** Reader vocabulary → the role editor's seniority options. */
const SENIORITY_LABEL: Record<string, string> = {
  intern: "Intern",
  junior: "Junior",
  mid: "Mid",
  senior: "Senior",
  lead: "Lead",
  principal: "Principal",
  director: "Director",
  executive: "C-Level",
};

const EMPLOYMENT = new Set(["full_time", "part_time", "contract", "temporary", "internship"]);
const WORK = new Set(["remote", "hybrid", "onsite"]);

function uniq(list: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const t = raw.trim();
    const k = t.toLowerCase();
    if (!t || seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  return out;
}

/** What the reader returned → the role's own field names and values. */
export function blueprintToPrefill(
  bp: JdBlueprint,
  requirements: readonly BlueprintRequirement[],
  descriptionText: string,
): JdPrefill {
  const out: JdPrefill = {};
  if (bp.title?.value) out.title = bp.title.value.trim();
  const text = descriptionText.trim();
  if (text) out.description = text;
  if (bp.location?.value) out.location = bp.location.value.trim();
  if (bp.workModel?.value && WORK.has(bp.workModel.value)) out.work_model = bp.workModel.value;
  if (bp.employmentType?.value && EMPLOYMENT.has(bp.employmentType.value)) {
    out.employment_type = bp.employmentType.value as PositionEditInitial["employment_type"];
  }
  const sen = bp.seniority?.value ? SENIORITY_LABEL[bp.seniority.value] : undefined;
  if (sen) out.seniority = sen;
  if (bp.team?.value) out.department = bp.team.value.trim();
  // Both ends or neither, as on the intake: one end alone blocks the form.
  if (bp.salaryMin && bp.salaryMax && bp.salaryMax.value >= bp.salaryMin.value) {
    out.budget_min = String(bp.salaryMin.value);
    out.budget_max = String(bp.salaryMax.value);
    if (bp.currency?.value) out.currency = bp.currency.value;
    if (bp.compensationPeriod?.value) out.budget_period = bp.compensationPeriod.value;
  }
  if (bp.targetStartDate?.value) out.target_start_date = bp.targetStartDate.value;
  const by = (tag: BlueprintRequirement["tag"]) =>
    uniq(requirements.filter((r) => r.tag === tag).map((r) => r.text));
  const must = by("must_have");
  const nice = by("nice_to_have");
  const train = by("trainable");
  if (must.length) out.must_have_skills = must.slice(0, 30);
  if (nice.length) out.nice_to_have_skills = nice.slice(0, 30);
  if (train.length) out.trainable_skills = train.slice(0, 30);
  return out;
}

/**
 * Fills what a read left empty from a second read: `extra` never overwrites a
 * value `base` already has (the model read first, then the instant reader).
 */
export function mergePrefill(base: JdPrefill, extra: JdPrefill): JdPrefill {
  const out: JdPrefill = { ...base };
  for (const [k, v] of Object.entries(extra) as [keyof JdPrefill, unknown][]) {
    const cur = out[k];
    const empty = cur === undefined || (Array.isArray(cur) ? cur.length === 0 : String(cur).trim() === "");
    if (!empty || v === undefined) continue;
    if (Array.isArray(v) ? v.length === 0 : String(v).trim() === "") continue;
    (out as Record<string, unknown>)[k] = v;
  }
  return out;
}

/**
 * The plain facts (jd-obvious-facts) for whatever a read left empty, so the
 * first summary is never nearly empty when the description states them
 * (QA 18 Dec, finding 1a).
 */
export function withObviousFacts(prefill: JdPrefill, text: string, title?: string | null): JdPrefill {
  const facts = readObviousFacts(text, title ?? prefill.title ?? null);
  const extra: JdPrefill = {};
  if (facts.seniority && SENIORITY_LABEL[facts.seniority]) extra.seniority = SENIORITY_LABEL[facts.seniority];
  if (facts.workModel) extra.work_model = facts.workModel;
  if (facts.location) extra.location = facts.location;
  if (facts.mustHaves?.length) extra.must_have_skills = uniq(facts.mustHaves);
  if (facts.niceToHaves?.length) extra.nice_to_have_skills = uniq(facts.niceToHaves);
  const merged = mergePrefill(prefill, extra);
  // Office days only describe a hybrid role, whichever read named it.
  if (facts.onsiteDays && merged.work_model === "hybrid" && merged.onsite_days === undefined) {
    merged.onsite_days = facts.onsiteDays;
  }
  return merged;
}

/**
 * Everything one read of a description gives the role: the model's answer
 * when there is one, then the instant reader, then the plain facts — each
 * only filling what the one before left empty. `read` is null when the model
 * read failed or timed out. With `keepDescription: false` the text itself is
 * not part of the prefill (the editor already holds it).
 */
export function prefillFromRead(
  read: { blueprint: JdBlueprint; requirements: readonly BlueprintRequirement[] } | null,
  text: string,
  opts: { title?: string | null; keepDescription?: boolean } = {},
): JdPrefill {
  const desc = opts.keepDescription === false ? "" : text;
  const fromModel = read ? blueprintToPrefill(read.blueprint, read.requirements, desc) : {};
  const quick = quickReadJd(text);
  const merged = mergePrefill(fromModel, blueprintToPrefill(quick.blueprint, quick.requirements, desc));
  return withObviousFacts(merged, text, opts.title ?? merged.title ?? null);
}

/**
 * The basics typed on the New role page win over what was read. A read title
 * the typed one replaced is kept as read_title, so it can be offered (never
 * applied) when the two clearly differ (jdTitleMismatch).
 */
export function withTypedBasics(prefill: JdPrefill, typed: Partial<JdPrefill>): JdPrefill {
  const out: JdPrefill = { ...prefill };
  for (const [k, v] of Object.entries(typed) as [keyof JdPrefill, unknown][]) {
    if (typeof v === "string" && v.trim()) (out as Record<string, unknown>)[k] = v.trim();
  }
  const read = prefill.title?.trim();
  if (read && out.title && out.title !== read) out.read_title = read;
  return out;
}

/** A title reduced to its words: lower case, punctuation and extra spaces gone. */
export function normalizeRoleTitle(title: string | null | undefined): string {
  return String(title ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * The title the job description is for, when it clearly differs from the
 * title the client typed; otherwise null. "Clearly differs" means neither
 * title, word for word, contains the other once case and punctuation are
 * ignored: "Data Engineer" and "Senior Data Engineer" are the same role,
 * "Ops Manager" and "Senior Data Engineer" are not (QA 18 Dec, finding 4).
 * Only ever offered to the client; nothing is overwritten.
 */
export function jdTitleMismatch(
  typedTitle: string | null | undefined,
  readTitle: string | null | undefined,
): string | null {
  const typed = normalizeRoleTitle(typedTitle);
  const read = normalizeRoleTitle(readTitle);
  if (!typed || !read) return null;
  const a = ` ${typed} `;
  const b = ` ${read} `;
  if (a.includes(b) || b.includes(a)) return null;
  return String(readTitle).trim().replace(/\s+/g, " ");
}

function isEmpty(v: unknown, key: string): boolean {
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v !== "string") return v === null || v === undefined;
  const t = v.trim();
  // Defaults nobody chose count as empty.
  if (key === "currency" && t === "USD") return true;
  if (key === "budget_period" && t === "year") return true;
  return t === "";
}

/**
 * Fill the role's empty fields from the prefill. Returns the new state and
 * the list of fields that were filled, for the "read from your description"
 * summary.
 */
export function applyJdPrefill<S extends Record<string, unknown>>(
  state: S,
  prefill: JdPrefill,
): { state: S; filled: (keyof JdPrefill)[] } {
  const next: Record<string, unknown> = { ...state };
  const filled: (keyof JdPrefill)[] = [];
  for (const [key, value] of Object.entries(prefill) as [keyof JdPrefill, unknown][]) {
    if (value === undefined || !(key in state)) continue;
    if (Array.isArray(value) ? value.length === 0 : String(value).trim() === "") continue;
    if (!isEmpty(state[key], key)) continue;
    next[key] = value;
    filled.push(key);
  }
  return { state: next as S, filled };
}

/* ------------------------------------------------------------- hand-over -- */

const KEY = (positionId: string) => `taasflow.jd-prefill.${positionId}`;

export function storeJdPrefill(positionId: string, prefill: JdPrefill): void {
  try {
    window.sessionStorage.setItem(KEY(positionId), JSON.stringify(prefill));
  } catch {
    /* storage unavailable: the client fills the wizard by hand, as before */
  }
}

/** Read once: the hand-over is removed as it is read. */
export function takeJdPrefill(positionId: string): JdPrefill | null {
  try {
    const raw = window.sessionStorage.getItem(KEY(positionId));
    if (!raw) return null;
    window.sessionStorage.removeItem(KEY(positionId));
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as JdPrefill) : null;
  } catch {
    return null;
  }
}

/** Plain-language labels for the summary card. */
export const PREFILL_LABELS: Record<keyof JdPrefill, string> = {
  title: "Role title",
  read_title: "Title in the description",
  description: "Job description",
  location: "Location",
  work_model: "Work arrangement",
  onsite_days: "Days in the office",
  employment_type: "Employment type",
  seniority: "Seniority",
  department: "Team",
  budget_min: "Salary from",
  budget_max: "Salary to",
  currency: "Currency",
  budget_period: "Pay period",
  target_start_date: "Start date",
  must_have_skills: "Must-haves",
  nice_to_have_skills: "Nice-to-haves",
  trainable_skills: "Can be trained",
};

/** Which wizard step holds each field, for the summary's "Change" links. */
export const PREFILL_STEP: Record<keyof JdPrefill, number> = {
  title: 1,
  read_title: 1,
  description: 1,
  seniority: 1,
  department: 1,
  employment_type: 1,
  must_have_skills: 2,
  nice_to_have_skills: 2,
  trainable_skills: 2,
  location: 3,
  work_model: 3,
  onsite_days: 3,
  budget_min: 3,
  budget_max: 3,
  currency: 3,
  budget_period: 3,
  target_start_date: 3,
};
