/**
 * Edit in place on the role summary and the role brief (test report 18 Dec,
 * "Intake editing is not in place"). Clicking "Change" turns one row into its
 * control right there: pills for seniority / work arrangement / employment
 * type, chips for must-haves and nice-to-haves, two number fields for the
 * salary, a text box for title and location. ✓ Save writes through the role
 * editor's own save (savePositionEdit); nothing here talks to the server.
 *
 * Pure: the rules each row applies before it saves, the patch it saves, and
 * the line Deep Search Radar says once it has ("Got it — Senior, hybrid,
 * Lisbon"). Tested directly.
 */
import {
  BUDGET_PERIOD_OPTIONS,
  CURRENCY_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  SENIORITY_OPTIONS,
  WORK_MODEL_OPTIONS,
} from "@/lib/positions/field-registry";
import { roleValueLabel, salaryRangeLabel, seniorityLabel } from "@/lib/positions/role-value-labels";

/** The role values a summary row can show and edit. */
export type InlineValues = {
  title: string;
  seniority: string;
  department: string;
  employment_type: string;
  work_model: string;
  /** Days a week in the office for a hybrid role (1–5), or "" when not known. */
  onsite_days: number | "";
  location: string;
  currency: string;
  budget_min: string;
  budget_max: string;
  budget_period: string;
  target_start_date: string;
  must_have_skills: string[];
  nice_to_have_skills: string[];
  trainable_skills: string[];
  description: string;
};

/** One row of the summary. "salary" stands for the four pay fields. */
export type InlineRowKey =
  | "title"
  | "seniority"
  | "department"
  | "employment_type"
  | "work_model"
  | "location"
  | "salary"
  | "target_start_date"
  | "must_have_skills"
  | "nice_to_have_skills"
  | "trainable_skills"
  | "description";

export type InlineKind = "text" | "pills" | "work" | "salary" | "chips" | "date" | "advanced";

/** How each row edits. The description is long text: it opens the full form. */
export const INLINE_KIND: Readonly<Record<InlineRowKey, InlineKind>> = {
  title: "text",
  seniority: "pills",
  department: "text",
  employment_type: "pills",
  // Pills plus a days stepper for a hybrid role (QA round 3, A1).
  work_model: "work",
  location: "text",
  salary: "salary",
  target_start_date: "date",
  must_have_skills: "chips",
  nice_to_have_skills: "chips",
  trainable_skills: "chips",
  description: "advanced",
};

export const INLINE_LABEL: Readonly<Record<InlineRowKey, string>> = {
  title: "Role title",
  seniority: "Seniority",
  department: "Team",
  employment_type: "Employment type",
  work_model: "Work arrangement",
  location: "Location",
  salary: "Salary",
  target_start_date: "Start date",
  must_have_skills: "Must-haves",
  nice_to_have_skills: "Nice-to-haves",
  trainable_skills: "Can be trained",
  description: "Job description",
};

/** The role editor step that holds each row, for "Advanced settings". */
export const INLINE_STEP: Readonly<Record<InlineRowKey, number>> = {
  title: 1,
  seniority: 1,
  department: 1,
  employment_type: 1,
  description: 1,
  must_have_skills: 2,
  nice_to_have_skills: 2,
  trainable_skills: 2,
  work_model: 3,
  location: 3,
  salary: 3,
  target_start_date: 3,
};

/** The form field each row focuses in the full form (its data-field). */
export const INLINE_FOCUS_FIELD: Readonly<Record<InlineRowKey, string>> = {
  title: "title",
  seniority: "seniority",
  department: "department",
  employment_type: "employment_type",
  work_model: "work_model",
  location: "location",
  salary: "budget_min",
  target_start_date: "target_start_date",
  must_have_skills: "must_have_skills",
  nice_to_have_skills: "nice_to_have_skills",
  trainable_skills: "trainable_skills",
  description: "description",
};

/** The summary's order: the order of the role editor. */
export const INLINE_ORDER: readonly InlineRowKey[] = [
  "title",
  "seniority",
  "department",
  "employment_type",
  "work_model",
  "location",
  "salary",
  "target_start_date",
  "must_have_skills",
  "nice_to_have_skills",
  "trainable_skills",
  "description",
];

export type PillOption = { value: string; label: string };

/** The pill choices, the role editor's own options (never new values). */
export function inlinePillOptions(key: InlineRowKey): readonly PillOption[] {
  if (key === "seniority") return SENIORITY_OPTIONS;
  if (key === "work_model") return WORK_MODEL_OPTIONS;
  if (key === "employment_type") return EMPLOYMENT_TYPE_OPTIONS;
  return [];
}
export const INLINE_CURRENCIES = CURRENCY_OPTIONS;
export const INLINE_PERIODS = BUDGET_PERIOD_OPTIONS;

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => str(x).trim()).filter(Boolean) : [];

/** Office days the summary can show: a whole number from 1 to 5, else "". */
export function officeDays(v: unknown): number | "" {
  const n = typeof v === "number" ? v : Number(str(v).trim());
  if (str(v).trim() === "" || !Number.isInteger(n) || n < 1 || n > 5) return "";
  return n;
}

export const MIN_OFFICE_DAYS = 1;
export const MAX_OFFICE_DAYS = 5;

/**
 * The work arrangement in words: "Hybrid · 3 days in Lisbon" when the office
 * days are known (QA round 3, A1: the row said "Hybrid" and the launch page
 * later asked which days), "Hybrid · 3 days on site" with no place.
 */
export function workArrangementLine(v: Pick<InlineValues, "work_model" | "onsite_days" | "location">): string {
  const base = roleValueLabel(v.work_model);
  const days = officeDays(v.onsite_days);
  if (v.work_model !== "hybrid" || days === "") return base;
  const n = `${days} ${days === 1 ? "day" : "days"}`;
  const place = v.location.split(",")[0]?.trim();
  return `${base} · ${n} ${place ? `in ${place}` : "on site"}`;
}

/** Any role-shaped object (the editor's form, a JD prefill) → summary values. */
export function toInlineValues(v: Record<string, unknown>): InlineValues {
  return {
    title: str(v.title),
    seniority: str(v.seniority),
    department: str(v.department),
    employment_type: str(v.employment_type),
    work_model: str(v.work_model),
    onsite_days: officeDays(v.onsite_days),
    location: str(v.location),
    currency: str(v.currency),
    budget_min: str(v.budget_min),
    budget_max: str(v.budget_max),
    budget_period: str(v.budget_period),
    target_start_date: str(v.target_start_date),
    must_have_skills: strList(v.must_have_skills),
    nice_to_have_skills: strList(v.nice_to_have_skills),
    trainable_skills: strList(v.trainable_skills),
    description: str(v.description),
  };
}

/** True when the row has something to show. */
export function rowHasValue(key: InlineRowKey, v: InlineValues): boolean {
  if (key === "salary") return !!(v.budget_min.trim() || v.budget_max.trim());
  if (key === "description") return v.description.replace(/<[^>]*>/g, "").trim().length > 0;
  const value = v[key];
  return Array.isArray(value) ? value.length > 0 : String(value ?? "").trim().length > 0;
}

/** The rows shown when nothing was just read: every row the role has filled. */
export function filledRows(v: InlineValues): InlineRowKey[] {
  return INLINE_ORDER.filter((k) => rowHasValue(k, v));
}

/** The row's value in words, as the summary shows it. */
export function inlineDisplay(key: InlineRowKey, v: InlineValues): string {
  switch (key) {
    case "salary": {
      const per = v.budget_period || "year";
      return (
        salaryRangeLabel(v.currency, v.budget_min, v.budget_max, `per ${per}`) ||
        `${v.currency} ${v.budget_min}–${v.budget_max} per ${per}`.trim()
      );
    }
    case "description": {
      const chars = v.description.replace(/<[^>]*>/g, "").trim().length;
      return `${chars.toLocaleString("en-US")} characters, saved with the role`;
    }
    case "seniority":
      return seniorityLabel(v.seniority);
    case "work_model":
      return workArrangementLine(v);
    case "employment_type":
      return roleValueLabel(v[key]);
    case "must_have_skills":
    case "nice_to_have_skills":
    case "trainable_skills":
      return v[key].join(" · ");
    default:
      return String(v[key] ?? "");
  }
}

/**
 * Adds what was typed as chips: commas split it, blanks go, and a chip that is
 * already there (any case) is not added twice.
 */
export function addChips(list: readonly string[], typed: string): string[] {
  const out = [...list];
  const seen = new Set(list.map((x) => x.trim().toLowerCase()));
  for (const part of typed.split(",")) {
    const t = part.trim().replace(/\s+/g, " ").slice(0, 120);
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
  }
  return out;
}

/** The days stepper: one step up or down, kept between 1 and 5 (unset steps up to 1). */
export function stepOfficeDays(days: number | "", delta: 1 | -1): number {
  const cur = officeDays(days);
  if (cur === "") return MIN_OFFICE_DAYS;
  return Math.min(MAX_OFFICE_DAYS, Math.max(MIN_OFFICE_DAYS, cur + delta));
}

export function removeChip(list: readonly string[], index: number): string[] {
  return list.filter((_, i) => i !== index);
}

/** A row's draft while it is open. */
export type InlineDraft =
  | { kind: "text" | "pills" | "date"; value: string }
  | { kind: "work"; value: string; days: number | "" }
  | { kind: "chips"; value: string[] }
  | { kind: "salary"; currency: string; min: string; max: string; period: string };

export function draftFor(key: InlineRowKey, v: InlineValues): InlineDraft | null {
  const kind = INLINE_KIND[key];
  if (kind === "advanced") return null;
  if (kind === "salary") {
    return {
      kind,
      currency: v.currency || "USD",
      min: v.budget_min,
      max: v.budget_max,
      period: v.budget_period || "year",
    };
  }
  if (kind === "chips") return { kind, value: [...(v[key as "must_have_skills"] ?? [])] };
  if (kind === "work") return { kind, value: v.work_model, days: officeDays(v.onsite_days) };
  return { kind, value: String(v[key as "title"] ?? "") };
}

const amount = (s: string) => s.replace(/[^\d.]/g, "");

/** What stops a row from saving, in plain words; null when it can save. */
export function inlineError(key: InlineRowKey, d: InlineDraft): string | null {
  if (d.kind === "salary") {
    const min = amount(d.min);
    const max = amount(d.max);
    if (!min && !max) return null;
    if (!min || !max) return "Add both ends of the range, or clear both.";
    if (Number(max) < Number(min)) return "The top of the range is below the bottom.";
    return null;
  }
  if (d.kind === "chips") {
    if (key === "must_have_skills" && d.value.length === 0) return "Keep at least one must-have.";
    return null;
  }
  if (d.kind === "work") {
    if (d.value === "hybrid" && d.days !== "" && officeDays(d.days) === "")
      return "Office days are between 1 and 5 a week.";
    return null;
  }
  if (key === "title" && d.value.trim().length < 2) return "Give the role a title.";
  return null;
}

/** The role fields a row's draft writes. */
export function inlinePatch(key: InlineRowKey, d: InlineDraft): Partial<InlineValues> {
  if (d.kind === "salary") {
    return {
      currency: d.currency,
      budget_min: amount(d.min),
      budget_max: amount(d.max),
      budget_period: d.period || "year",
    };
  }
  if (d.kind === "chips") return { [key]: [...d.value] } as Partial<InlineValues>;
  if (d.kind === "work") {
    // Office days only describe a hybrid role; any other choice clears them.
    return { work_model: d.value, onsite_days: d.value === "hybrid" ? officeDays(d.days) : "" };
  }
  return { [key]: d.kind === "text" ? d.value.trim() : d.value } as Partial<InlineValues>;
}

/**
 * Deep Search Radar's line once a row is saved: the role's basics for a basic
 * field ("Got it — Senior, hybrid, Lisbon"), otherwise what changed.
 */
export function inlineAckLine(key: InlineRowKey, v: InlineValues): string {
  if (key === "salary") {
    const pay = inlineDisplay("salary", v);
    return rowHasValue("salary", v) ? `Got it — ${pay}.` : "Got it — no salary range for now.";
  }
  if (key === "must_have_skills" || key === "nice_to_have_skills" || key === "trainable_skills") {
    const n = v[key].length;
    const what =
      key === "must_have_skills"
        ? n === 1
          ? "must-have to screen against"
          : "must-haves to screen against"
        : key === "nice_to_have_skills"
          ? n === 1
            ? "nice-to-have"
            : "nice-to-haves"
          : n === 1
            ? "skill that can be trained"
            : "skills that can be trained";
    return `Got it — ${n} ${what}.`;
  }
  const basics = [
    seniorityLabel(v.seniority),
    roleValueLabel(v.work_model).toLowerCase(),
    v.location.trim(),
  ].filter(Boolean);
  if (basics.length === 0) return v.title.trim() ? `Got it — ${v.title.trim()}.` : "Got it.";
  return `Got it — ${basics.join(", ")}.`;
}
