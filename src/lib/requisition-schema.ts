// Canonical requisition (job) domain schema shared by client wizard and server.
// Structured fields live here; free-text job description stays a separate field
// and never substitutes for structured decision-critical data.
import { z } from "zod";
import { dedupeLocationParts } from "@/lib/jobs/location-format";

/* ------------------------------------------------------------------ */
/* Reference data                                                      */
/* ------------------------------------------------------------------ */

const COUNTRIES_BY_CODE: ReadonlyArray<{ code: string; name: string }> = [
  { code: "AE", name: "United Arab Emirates" },
  { code: "AR", name: "Argentina" },
  { code: "AT", name: "Austria" },
  { code: "AU", name: "Australia" },
  { code: "BE", name: "Belgium" },
  { code: "BG", name: "Bulgaria" },
  { code: "BR", name: "Brazil" },
  { code: "CA", name: "Canada" },
  { code: "CH", name: "Switzerland" },
  { code: "CL", name: "Chile" },
  { code: "CN", name: "China" },
  { code: "CO", name: "Colombia" },
  { code: "CZ", name: "Czechia" },
  { code: "DE", name: "Germany" },
  { code: "DK", name: "Denmark" },
  { code: "EE", name: "Estonia" },
  { code: "EG", name: "Egypt" },
  { code: "ES", name: "Spain" },
  { code: "FI", name: "Finland" },
  { code: "FR", name: "France" },
  { code: "GB", name: "United Kingdom" },
  { code: "GR", name: "Greece" },
  { code: "HK", name: "Hong Kong SAR" },
  { code: "HR", name: "Croatia" },
  { code: "HU", name: "Hungary" },
  { code: "ID", name: "Indonesia" },
  { code: "IE", name: "Ireland" },
  { code: "IL", name: "Israel" },
  { code: "IN", name: "India" },
  { code: "IT", name: "Italy" },
  { code: "JP", name: "Japan" },
  { code: "KE", name: "Kenya" },
  { code: "KR", name: "South Korea" },
  { code: "LT", name: "Lithuania" },
  { code: "LU", name: "Luxembourg" },
  { code: "LV", name: "Latvia" },
  { code: "MA", name: "Morocco" },
  { code: "MX", name: "Mexico" },
  { code: "MY", name: "Malaysia" },
  { code: "NG", name: "Nigeria" },
  { code: "NL", name: "Netherlands" },
  { code: "NO", name: "Norway" },
  { code: "NZ", name: "New Zealand" },
  { code: "PE", name: "Peru" },
  { code: "PH", name: "Philippines" },
  { code: "PL", name: "Poland" },
  { code: "PT", name: "Portugal" },
  { code: "QA", name: "Qatar" },
  { code: "RO", name: "Romania" },
  { code: "RS", name: "Serbia" },
  { code: "SA", name: "Saudi Arabia" },
  { code: "SE", name: "Sweden" },
  { code: "SG", name: "Singapore" },
  { code: "SI", name: "Slovenia" },
  { code: "SK", name: "Slovakia" },
  { code: "TH", name: "Thailand" },
  { code: "TR", name: "Türkiye" },
  { code: "TW", name: "Taiwan" },
  { code: "UA", name: "Ukraine" },
  { code: "US", name: "United States" },
  { code: "UY", name: "Uruguay" },
  { code: "VN", name: "Vietnam" },
  { code: "ZA", name: "South Africa" },
  { code: "XX", name: "Unspecified / legacy" },
];

// Display order is always alphabetical by name so dropdowns and type-ahead
// behave predictably; lookup maps stay keyed by code.
export const COUNTRIES: ReadonlyArray<{ code: string; name: string }> = Object.freeze(
  [...COUNTRIES_BY_CODE].sort((a, b) => a.name.localeCompare(b.name, "en")),
);

const COUNTRY_BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c.name]));
const COUNTRY_CODE_BY_NAME = new Map(COUNTRIES.map((c) => [c.name.trim().toLowerCase(), c.code]));
COUNTRY_CODE_BY_NAME.set("brasil", "BR");
COUNTRY_CODE_BY_NAME.set("united states of america", "US");
COUNTRY_CODE_BY_NAME.set("usa", "US");
COUNTRY_CODE_BY_NAME.set("uk", "GB");

export const countryName = (code: string) => COUNTRY_BY_CODE.get(code) ?? code;

export function normalizeCountryCode(raw: unknown): string {
  const v = typeof raw === "string" ? raw.trim() : "";
  if (!v) return "";
  const upper = v.toUpperCase();
  if (COUNTRY_BY_CODE.has(upper)) return upper;
  return COUNTRY_CODE_BY_NAME.get(v.toLowerCase()) ?? "";
}

export const TRAVEL_EXPECTATIONS = [
  { value: "none", label: "No travel" },
  { value: "occasional", label: "Occasional (up to 10%)" },
  { value: "regular", label: "Regular (10–25%)" },
  { value: "frequent", label: "Frequent (25–50%)" },
  { value: "extensive", label: "Extensive (50%+)" },
] as const;

/**
 * Briefs generated from a job description arrive as free text ("None",
 * "Not required", "Minimal travel"). The editor stores an enum, so anything
 * that is not one of the five values is normalised here rather than blocking
 * the save with a validation error nobody can act on.
 */
export function normalizeTravelExpectation(raw: unknown): "" | (typeof TRAVEL_EXPECTATIONS)[number]["value"] {
  const v = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!v) return "";
  const exact = TRAVEL_EXPECTATIONS.find((t) => t.value === v);
  if (exact) return exact.value;
  if (/(^|\b)(no|none|not required|not expected|zero)\b/.test(v)) return "none";
  if (/minimal|rare|occasion|ad hoc|sometimes/.test(v)) return "occasional";
  if (/regular|monthly|quarterly/.test(v)) return "regular";
  if (/frequent|often|weekly/.test(v)) return "frequent";
  if (/extensive|heavy|constant/.test(v)) return "extensive";
  return "";
}

/** Values that say nothing was decided; a candidate is never shown them. */
const TRAVEL_PLACEHOLDERS = new Set(["unknown", "n/a", "na", "tbd", "tbc", "not specified", "-"]);

/**
 * The travel line as a person reads it. The posting's travel text is free
 * text, but it starts from the stored option, so a bare option value
 * ("frequent") can reach the job page. A bare option is shown in the option's
 * own words, without the editor's percentage band, which nobody stated for
 * this role; a placeholder is not shown at all. Any other text is the author's
 * own sentence and is returned as written.
 */
export function travelText(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (!text) return "";
  const key = text.toLowerCase();
  if (TRAVEL_PLACEHOLDERS.has(key)) return "";
  const option = TRAVEL_EXPECTATIONS.find((t) => t.value === key);
  return option ? option.label.replace(/\s*\(.*\)$/, "") : text;
}

/**
 * Timezone fields are machine-read for overlap checks, so only an IANA zone or
 * a UTC offset is kept. Prose such as "Not specified, but likely Brazil time
 * zones." is dropped instead of being shown as an anchor.
 */
export function normalizeTimezoneAnchor(raw: unknown): string {
  const v = typeof raw === "string" ? raw.trim() : "";
  if (!v || v.length > 80) return "";
  if (/^[A-Za-z]+\/[A-Za-z0-9_+\-/]+$/.test(v)) return v;
  // Tolerate spacing in offsets — "GMT +1", "utc + 2" — people type them, and
  // rejecting the spaced form is not a meaning anyone intends. Canonical form
  // out: "GMT+1".
  const offset = v.match(/^(UTC|GMT)\s*(([+-])\s*(\d{1,2})(:\d{2})?)?$/i);
  if (offset) {
    const [, prefix, , sign, hours, minutes] = offset;
    return `${prefix.toUpperCase()}${sign ? `${sign}${Number(hours)}${minutes ?? ""}` : ""}`;
  }
  return "";
}



/**
 * Timezone suggestions for the role editor, one per intake band.
 *
 * Both timezone inputs were plain free text with no suggestions, so a
 * non-technical hirer had to know that "Europe/Berlin" is the expected shape —
 * and a remote role could not be saved without one (audit #9, item 18). The
 * labels are the eight bands the intake form already offers; the VALUE is a
 * representative zone, because `normalizeTimezoneAnchor` accepts IANA zones
 * and UTC offsets, not band tokens like "uk_ireland".
 *
 * Suggestions, not a closed list: the field still accepts any zone the
 * normaliser can read, so existing values keep working.
 */
export const TIMEZONE_ANCHOR_SUGGESTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "America/Los_Angeles", label: "Americas West (UTC−8 to UTC−6)" },
  { value: "America/New_York", label: "Americas East (UTC−5 to UTC−3)" },
  { value: "Europe/London", label: "UK and Ireland (UTC+0 to UTC+1)" },
  { value: "Europe/Berlin", label: "Europe Central (UTC+1 to UTC+3)" },
  { value: "Africa/Nairobi", label: "Middle East and Africa (UTC+2 to UTC+4)" },
  { value: "Asia/Kolkata", label: "South Asia (UTC+5 to UTC+6)" },
  { value: "Asia/Singapore", label: "Asia Pacific (UTC+7 to UTC+9)" },
  { value: "Australia/Sydney", label: "Australia and New Zealand (UTC+10 to UTC+13)" },
];

export const COMPENSATION_VISIBILITY = [
  { value: "internal", label: "TaaSFlow team only" },
  { value: "client", label: "Client hiring team" },
  { value: "public", label: "Shown on the job board" },
] as const;

/* ------------------------------------------------------------------ */
/* Evaluation priorities (client-adjustable weights)                   */
/* ------------------------------------------------------------------ */

export const WEIGHT_DIMENSIONS = [
  { key: "skills", label: "Skills & tools", help: "Depth of the must-have technical/functional skills." },
  { key: "experience", label: "Relevant experience", help: "Years and scope in comparable roles." },
  { key: "industry", label: "Industry context", help: "Familiarity with your sector and its constraints." },
  { key: "seniority", label: "Seniority & scope", help: "Ownership level, team size, decision scope." },
  { key: "credentials", label: "Credentials & licences", help: "Degrees, certifications, regulated licences." },
  { key: "language", label: "Languages", help: "Working-language proficiency." },
  { key: "logistics", label: "Location & logistics", help: "Location, work model, timezone overlap, travel." },
] as const;

export type WeightKey = (typeof WEIGHT_DIMENSIONS)[number]["key"];

/** Safe limits: no single dimension can dominate or be zeroed out. */
export const WEIGHT_MIN = 5;
export const WEIGHT_MAX = 35;
export const DEFAULT_WEIGHTS: Record<WeightKey, number> = {
  skills: 25,
  experience: 20,
  industry: 15,
  seniority: 15,
  credentials: 10,
  language: 8,
  logistics: 7,
};

export const weightsSchema = z
  .record(z.string(), z.number())
  .transform((raw) => {
    const out = {} as Record<WeightKey, number>;
    for (const d of WEIGHT_DIMENSIONS) {
      const v = Number(raw[d.key]);
      out[d.key] = Number.isFinite(v) ? Math.round(v) : DEFAULT_WEIGHTS[d.key];
    }
    return out;
  })
  .superRefine((w, ctx) => {
    for (const d of WEIGHT_DIMENSIONS) {
      if (w[d.key] < WEIGHT_MIN || w[d.key] > WEIGHT_MAX) {
        ctx.addIssue({
          code: "custom",
          message: `${d.label} must stay between ${WEIGHT_MIN}% and ${WEIGHT_MAX}% so no single signal can dominate the evaluation.`,
        });
      }
    }
  });

export type EvaluationWeights = Record<WeightKey, number>;

export function normalizeWeights(input: Partial<Record<string, unknown>> | null | undefined): EvaluationWeights {
  const out = { ...DEFAULT_WEIGHTS };
  if (input && typeof input === "object") {
    for (const d of WEIGHT_DIMENSIONS) {
      const v = Number((input as Record<string, unknown>)[d.key]);
      if (Number.isFinite(v)) out[d.key] = Math.min(WEIGHT_MAX, Math.max(WEIGHT_MIN, Math.round(v)));
    }
  }
  return out;
}

/** Rescale to exactly 100 while respecting the per-dimension safe band. */
export function balanceWeights(input: EvaluationWeights): EvaluationWeights {
  const keys = WEIGHT_DIMENSIONS.map((d) => d.key);
  const out = { ...input };
  for (let guard = 0; guard < 50; guard++) {
    const total = keys.reduce((sum, k) => sum + out[k], 0);
    const diff = 100 - total;
    if (diff === 0) return out;
    const adjustable = keys.filter((k) =>
      diff > 0 ? out[k] < WEIGHT_MAX : out[k] > WEIGHT_MIN,
    );
    if (adjustable.length === 0) return out;
    const step = diff > 0 ? 1 : -1;
    for (const k of adjustable) {
      const total2 = keys.reduce((sum, kk) => sum + out[kk], 0);
      if (total2 === 100) break;
      out[k] += step;
    }
  }
  return out;
}

export function explainWeights(w: EvaluationWeights): string {
  const ranked = [...WEIGHT_DIMENSIONS].sort((a, b) => w[b.key] - w[a.key]);
  const top = ranked.slice(0, 2).map((d) => `${d.label} (${w[d.key]}%)`);
  const low = ranked[ranked.length - 1];
  return `Shortlists lead with ${top.join(" and ")}; ${low.label} carries the least weight (${w[low.key]}%). Every dimension keeps at least ${WEIGHT_MIN}% so a candidate can never be ranked on one signal alone.`;
}

/* ------------------------------------------------------------------ */
/* Locations                                                           */
/* ------------------------------------------------------------------ */

export const locationSchema = z.object({
  id: z.string().uuid().optional(),
  country_code: z.preprocess(normalizeCountryCode, z.string().trim().length(2, "Choose a country.").toUpperCase()),
  region: z.string().trim().max(120).default(""),
  city: z.string().trim().max(120).default(""),
  work_model: z.enum(["remote", "hybrid", "onsite"]),
  is_primary: z.boolean().default(false),
  headcount: z.number().int().min(1).max(999).nullable().default(null),
  timezone: z.string().trim().max(80).default(""),
  onsite_days_per_week: z.number().int().min(0).max(7).nullable().default(null),
  notes: z.string().trim().max(500).default(""),
});

export type RequisitionLocation = z.infer<typeof locationSchema>;

export function locationLabel(l: Pick<RequisitionLocation, "country_code" | "region" | "city">) {
  return dedupeLocationParts([l.city, l.region, countryName(l.country_code)]).join(", ");
}

/* ------------------------------------------------------------------ */
/* Requisition meta (the Phase 8 structured layer)                     */
/* ------------------------------------------------------------------ */

export const requisitionMetaSchema = z
  .object({
    position_id: z.string().uuid(),
    reference_code: z
      .string()
      .trim()
      .max(40)
      .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/, "Use letters, numbers, dot, dash, slash or underscore")
      .or(z.literal(""))
      .default(""),
    owner_user_id: z.string().uuid().nullable().default(null),
    travel_expectation: z.preprocess(
      normalizeTravelExpectation,
      z.enum(["none", "occasional", "regular", "frequent", "extensive", ""]),
    ).default(""),
    primary_timezone: z.string().trim().max(80).default(""),
    timezone_overlap_hours: z.number().int().min(0).max(12).nullable().default(null),
    target_start_date: z.string().trim().max(20).default(""),
    compensation_collected: z.boolean().default(false),
    compensation_visibility: z.enum(["internal", "client", "public"]).default("internal"),
    currency: z.string().trim().max(8).default("USD"),
    budget_min: z.string().trim().max(20).default(""),
    budget_max: z.string().trim().max(20).default(""),
    evaluation_weights: weightsSchema,
    locations: z.array(locationSchema).max(40).default([]),
    /** required when a scoring-relevant change is detected server-side */
    change_reason: z.string().trim().max(500).default(""),
  })
  .superRefine((v, ctx) => {
    // No location rows is a valid save. The intake records where a role is
    // based as one line ("Manchester, United Kingdom") on the role itself and
    // never creates structured rows, so requiring one here refused every save
    // of an intake role (owner report, 8 Oct: "it kept saying I didn't put
    // the city"). Structured rows are an optional refinement.
    if (v.locations.filter((l) => l.is_primary).length > 1) {
      ctx.addIssue({ code: "custom", path: ["locations"], message: "Only one location can be primary." });
    }
    const seen = new Set<string>();
    for (const l of v.locations) {
      const key = `${l.country_code}|${l.region.toLowerCase()}|${l.city.toLowerCase()}`;
      if (seen.has(key)) {
        ctx.addIssue({ code: "custom", path: ["locations"], message: `Duplicate location: ${locationLabel(l)}` });
      }
      seen.add(key);
      // A city/region and an on-site day count are worth having, but they are
      // optional answers on the intake, so they are never a reason a save
      // fails here. The quality checklist mentions them instead.
      if (l.work_model === "remote" && l.onsite_days_per_week !== null && l.onsite_days_per_week > 0) {
        ctx.addIssue({
          code: "custom",
          path: ["locations"],
          message: `${locationLabel(l)} is remote but requires on-site days — use hybrid instead.`,
        });
      }
    }
    // A remote role no longer BLOCKS on a timezone anchor.
    //
    // "Fully remote roles need a timezone anchor or a required overlap window"
    // stopped the save, and both timezone inputs were free text with no
    // suggestions — so a client who chose Remote (and was correctly told they
    // needed no location) hit a wall on a field they had no way to fill
    // confidently, and only discovered it on Save (audit #9, item 18).
    // Timezone is optional here; the non-blocking quality gap below still
    // nudges for it, which is the right place for a nudge.
    // A value the normaliser cannot read used to be accepted here, written to
    // the row, and then silently blanked by the next read — the field looked
    // like it forgot what was typed. If it will not survive the round-trip,
    // refuse it now and say what shapes do.
    if (v.primary_timezone.trim() && !normalizeTimezoneAnchor(v.primary_timezone)) {
      ctx.addIssue({
        code: "custom",
        path: ["primary_timezone"],
        message:
          "Timezone anchor not recognised — use a zone like America/New_York or an offset like UTC+1.",
      });
    }
    if (v.compensation_collected) {
      const min = Number(v.budget_min.replace(/[^\d.]/g, ""));
      const max = Number(v.budget_max.replace(/[^\d.]/g, ""));
      if (!v.budget_min.trim() || !v.budget_max.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["budget_min"],
          message: "Compensation is marked as collected — record the range or switch the toggle off.",
        });
      } else if (Number.isFinite(min) && Number.isFinite(max) && min > max) {
        ctx.addIssue({ code: "custom", path: ["budget_max"], message: "Maximum must be at least the minimum." });
      }
    }
    if (v.target_start_date && Number.isNaN(Date.parse(v.target_start_date))) {
      ctx.addIssue({ code: "custom", path: ["target_start_date"], message: "Invalid date." });
    }
  });

export type RequisitionMetaInput = z.input<typeof requisitionMetaSchema>;

/* ------------------------------------------------------------------ */
/* Job quality — missing decision-critical information, not a % guess  */
/* ------------------------------------------------------------------ */

export type QualityGapSeverity = "blocking" | "degrades" | "optional";

export type QualityGap = {
  id: string;
  severity: QualityGapSeverity;
  label: string;
  why: string;
  step?: number;
};

export type QualityInput = {
  title: string;
  description: string;
  seniority: string;
  employment_type: string;
  department: string;
  must_have_skills: string[];
  nice_to_have_skills: string[];
  disqualifier_tags: string[];
  responsibilities: string;
  experience: string;
  interview_process: string;
  screening_questions: { must_have?: string | null; why_asked?: string | null }[];
  locations: RequisitionLocation[];
  travel_expectation: string;
  primary_timezone: string;
  timezone_overlap_hours: number | null;
  target_start_date: string;
  headcount: number | "" | null;
  owner_user_id: string | null;
  reference_code: string;
  compensation_collected: boolean;
  open_worldwide?: boolean;
  /** The role's lifecycle status, so the summary is worded for where it is. */
  status?: string | null;
  /** The role's own work model and one-line location, as the intake records them. */
  work_model?: string | null;
  location_text?: string | null;
  /** Intake answers that bound a remote role without a city or anchor zone. */
  remote_timezones?: string[] | null;
  remote_anywhere_in_country?: boolean | null;
};


/** Statuses in which the role has not been submitted yet. */
/**
 * Nothing missing. These read "Every answer scoring depends on is present."
 * before, which parsed as a broken sentence (QA M3).
 */
export const READY_TO_SUBMIT_SUMMARY =
  "Ready to submit. You've answered everything we need to rank candidates.";
export const BRIEF_COMPLETE_SUMMARY = "Nothing is missing. You've answered everything we need to rank candidates.";

export function isDraftLikeStatus(status: string | null | undefined): boolean {
  const v = String(status ?? "draft") || "draft";
  return v === "draft" || v === "needs_clarification";
}

export function assessJobQuality(i: QualityInput): {
  gaps: QualityGap[];
  blocking: QualityGap[];
  degrades: QualityGap[];
  optional: QualityGap[];
  readiness: "not_scoreable" | "scoreable_with_gaps" | "decision_ready";
  summary: string;
} {
  const gaps: QualityGap[] = [];
  const add = (g: QualityGap) => gaps.push(g);

  if (i.title.trim().length < 2)
    add({ id: "title", severity: "blocking", label: "Job title", why: "Nothing can be matched without the role being named.", step: 1 });
  // Same floor as the intake: one must-have. Three or more is better, and
  // says so without blocking.
  // A job description counts, exactly as roleRequiredness() lets the save and
  // submit through on one: the must-haves are read out of it. The checklist
  // used to block on what the server accepts ("At least one must-have, or a
  // job description on step 1" — and the red box stayed with a JD pasted).
  const describedChars = (i.description ?? "").replace(/<[^>]*>/g, "").trim().length;
  if (i.must_have_skills.length < 1 && describedChars >= 40)
    add({ id: "must_haves_from_jd", severity: "degrades", label: "Must-haves listed (we'll read them from the description)", why: "Listing them yourself makes ranking more precise.", step: 2 });
  else if (i.must_have_skills.length < 1)
    add({ id: "must_haves", severity: "blocking", label: "At least one must-have requirement", why: "Must-haves are the backbone of evidence-based scoring.", step: 2 });
  else if (i.must_have_skills.length < 3)
    add({ id: "must_haves_depth", severity: "degrades", label: "Three or more must-haves", why: "Fewer than three makes ranking less precise.", step: 2 });
  // Seniority and employment type are optional on the intake and on save
  // (roleRequiredness), so the checklist must not call them "required": a
  // role submitted without a seniority opened the editor on a red "1 required
  // answer still missing — you can't submit this role yet".
  if (!i.seniority.trim())
    add({ id: "seniority", severity: "degrades", label: "Seniority level", why: "Scope and level decide whether strong candidates are over- or under-qualified.", step: 1 });
  // Where the role is based is answered by structured rows, by the intake's
  // one-line location, or by the role being remote (a remote role does not
  // need a place). Missing, it is a gap to improve — never a blocker.
  const workModel = (i.work_model ?? "").trim();
  const placeAnswered =
    i.locations.length > 0 ||
    Boolean((i.location_text ?? "").trim()) ||
    workModel === "remote" ||
    i.open_worldwide === true;
  if (!placeAnswered)
    add({ id: "locations", severity: "degrades", label: "Where the role is based", why: "Eligibility checks (right to work, commute) work better with a place.", step: 3 });

  if (!i.employment_type.trim())
    add({ id: "employment_type", severity: "degrades", label: "Employment type", why: "Contract vs permanent changes both the candidate pool and the eligibility checks.", step: 1 });

  if (i.disqualifier_tags.length === 0)
    add({ id: "disqualifiers", severity: "degrades", label: "Disqualifiers / critical gates", why: "Without hard gates, unsuitable candidates reach your shortlist and dilute it.", step: 4 });
  if (!i.experience.trim())
    add({ id: "experience", severity: "degrades", label: "Required experience", why: "Experience bands anchor the seniority signal in scoring.", step: 2 });
  if (i.responsibilities.trim().length < 40 && i.description.trim().length < 120)
    add({ id: "outcomes", severity: "degrades", label: "Role outcomes / responsibilities", why: "Outcomes let evidence extraction look for what this person must actually deliver.", step: 2 });
  // Time zone is optional, always. Remote time-zone bands or "anywhere in the
  // country" from the intake answer it as well as an anchor zone does.
  const needsTz = workModel === "remote" || i.locations.some((l) => l.work_model === "remote");
  const tzAnswered =
    Boolean(i.primary_timezone.trim()) ||
    i.timezone_overlap_hours !== null ||
    (i.remote_timezones ?? []).length > 0 ||
    i.remote_anywhere_in_country === true;
  if (needsTz && !tzAnswered)
    add({ id: "timezone", severity: "optional", label: "Time zones you can work with", why: "Remote hiring across countries fails on collaboration hours more often than on skills.", step: 3 });
  if (!i.headcount)
    add({ id: "headcount", severity: "degrades", label: "Hiring volume", why: "Volume drives pipeline sizing and delivery commitments.", step: 1 });
  // Unowned requisitions stall — nobody is accountable for delivery.
  // This is an ops concern, so we only degradation-flag it if we know who the owner should be (staff view).
  // For the client, we hide this gap entirely to avoid leaking internal assignment needs.
  if (!i.owner_user_id && i.owner_user_id !== null)
    add({ id: "owner", severity: "degrades", label: "Responsible admin", why: "Assignment ensures accountability for delivery.", step: 3 });

  if (!i.travel_expectation.trim())
    add({ id: "travel", severity: "optional", label: "Travel expectations", why: "Surfacing travel early avoids late-stage drop-off.", step: 4 });
  if (!i.target_start_date.trim())
    add({ id: "start_date", severity: "optional", label: "Target start date", why: "Notice periods can quietly disqualify otherwise perfect candidates.", step: 3 });
  if (!i.interview_process.trim())
    add({ id: "interview_process", severity: "optional", label: "Interview process", why: "Candidates convert better when the process is known upfront.", step: 4 });
  if (i.screening_questions.length === 0)
    add({ id: "screening", severity: "optional", label: "Screening questions", why: "Role-specific questions capture evidence a CV never contains.", step: 2 });
  // A published question must state the must-have it maps to and why it is
  // asked — the database refuses to activate the role otherwise, so this is a
  // blocker the checklist has to name before anyone clicks Activate.
  const unmappedScreening = i.screening_questions.filter(
    (q) => !String(q?.must_have ?? "").trim() || !String(q?.why_asked ?? "").trim(),
  ).length;
  if (unmappedScreening > 0)
    add({
      id: "screening_mapping",
      severity: "blocking",
      label:
        unmappedScreening === 1
          ? "1 screening question is not linked to a must-have"
          : `${unmappedScreening} screening questions are not linked to a must-have`,
      why: "Each question needs the must-have it tests and a one-line reason candidates can read before the role can go live.",
      step: 2,
    });
  if (!i.department.trim())
    add({ id: "department", severity: "optional", label: "Department / function", why: "Used to group and report on your roles.", step: 1 });
  if (i.nice_to_have_skills.length === 0)
    add({ id: "nice_to_have", severity: "optional", label: "Preferred requirements", why: "Preferred signals separate good from great once must-haves are met.", step: 2 });

  const blocking = gaps.filter((g) => g.severity === "blocking");
  const degrades = gaps.filter((g) => g.severity === "degrades");
  const optional = gaps.filter((g) => g.severity === "optional");

  const readiness = blocking.length > 0 ? "not_scoreable" : degrades.length > 0 ? "scoreable_with_gaps" : "decision_ready";

  // Worded by where the role is: "you can't submit this role yet" is only
  // true while it is still a draft. A role already submitted or live is told
  // what keeps the brief complete, not that it cannot be submitted.
  const n = blocking.length;
  const d = degrades.length;
  const summary = isDraftLikeStatus(i.status)
    ? readiness === "not_scoreable"
      ? `${n} required answer${n === 1 ? "" : "s"} still missing — you can keep editing, but you can't submit this role yet.`
      : readiness === "scoreable_with_gaps"
        ? `Ready to submit. ${d} optional answer${d === 1 ? "" : "s"} would improve your shortlist.`
        : READY_TO_SUBMIT_SUMMARY
    : readiness === "not_scoreable"
      ? `${n} answer${n === 1 ? "" : "s"} sourcing needs ${n === 1 ? "is" : "are"} still missing — add ${n === 1 ? "it" : "them"} to keep the brief complete.`
      : readiness === "scoreable_with_gaps"
        ? `Brief complete enough to source. ${d} optional answer${d === 1 ? "" : "s"} would improve your shortlist.`
        : BRIEF_COMPLETE_SUMMARY;


  return { gaps, blocking, degrades, optional, readiness, summary };
}
