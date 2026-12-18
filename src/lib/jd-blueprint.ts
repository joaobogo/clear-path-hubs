/**
 * The structured role blueprint read out of a job description.
 *
 * The intake's headline promise is "upload the job description, we build the
 * complete role blueprint". Until now the parser returned ONLY tagged
 * requirements, so a client who pasted a Senior Accountant JD still had to type
 * the title, location, compensation, employment type and seniority by hand —
 * and a client who UPLOADED a file got nothing at all, because only pasted text
 * was ever read (audit 15 Sep: INT-010, INT-013).
 *
 * This module is the contract both sides agree on. It is pure — no browser
 * globals, no server imports — so the endpoint, the intake wizard and the tests
 * all read the same field names and the same vocabularies.
 *
 * Every field is OPTIONAL and every field carries a confidence. A blueprint is
 * a suggestion, never an answer: the client sees what was read, and edits it.
 * Nothing here is written anywhere until they submit.
 */
import {
  COMP_CURRENCIES,
  COMP_PERIODS,
  EMPLOYMENT_TYPES,
  MAX_REQUIREMENT_CHARS,
  MIN_REQUIREMENT_CHARS,
  REQUIREMENT_TAGS,
  WORK_MODELS,
  normalizeRequirementKey,
  type EmploymentType,
  type RequirementTag,
} from "@/lib/express-intake-schema";

/** How sure the reader is. Drives which fields float to the top for review. */
export const BLUEPRINT_CONFIDENCE = ["high", "medium", "low"] as const;
export type BlueprintConfidence = (typeof BLUEPRINT_CONFIDENCE)[number];

/** Seniority vocabulary, matching what the role editor and publish gate use. */
export const BLUEPRINT_SENIORITY = [
  "intern",
  "junior",
  "mid",
  "senior",
  "lead",
  "principal",
  "director",
  "executive",
] as const;
export type BlueprintSeniority = (typeof BLUEPRINT_SENIORITY)[number];

/**
 * The employment vocabulary is the intake schema's, re-exported rather than
 * restated. Two copies of an enum is how a parser starts emitting a value the
 * database will refuse.
 */
export const BLUEPRINT_EMPLOYMENT = EMPLOYMENT_TYPES;
export type BlueprintEmployment = EmploymentType;

/** One read field: the value, and how sure the reader was. */
export type BlueprintField<T> = { value: T; confidence: BlueprintConfidence };

export type JdBlueprint = {
  title?: BlueprintField<string>;
  seniority?: BlueprintField<BlueprintSeniority>;
  location?: BlueprintField<string>;
  workModel?: BlueprintField<(typeof WORK_MODELS)[number]>;
  employmentType?: BlueprintField<BlueprintEmployment>;
  salaryMin?: BlueprintField<number>;
  salaryMax?: BlueprintField<number>;
  currency?: BlueprintField<string>;
  compensationPeriod?: BlueprintField<string>;
  team?: BlueprintField<string>;
  reportingLine?: BlueprintField<string>;
  targetStartDate?: BlueprintField<string>;
  /**
   * True when the description itself says the role cannot sponsor a visa, or
   * requires existing work authorisation. Lets the wizard answer the visa
   * question from the text instead of asking it twice (INT-015).
   */
  requiresExistingWorkAuth?: BlueprintField<boolean>;
  screeningQuestions?: BlueprintField<string[]>;
};

/** Requirements keep their existing shape — that part was already accurate. */
export type BlueprintRequirement = { text: string; tag: RequirementTag };

export type JdBlueprintResult = {
  blueprint: JdBlueprint;
  requirements: BlueprintRequirement[];
};

/* ------------------------------------------------------------- cleaning -- */

const isOneOf = <T extends readonly string[]>(list: T, v: unknown): v is T[number] =>
  typeof v === "string" && (list as readonly string[]).includes(v);

function confidenceOf(raw: unknown): BlueprintConfidence {
  return isOneOf(BLUEPRINT_CONFIDENCE, raw) ? raw : "low";
}

/**
 * Reads one field out of the model's reply.
 *
 * A model will happily return "" or "not stated" or "unknown" for a field it
 * could not find. Those are not values — treating them as ones would overwrite
 * a real answer with a placeholder, so they are dropped here rather than
 * downstream.
 */
function field<T>(raw: unknown, coerce: (v: unknown) => T | null): BlueprintField<T> | undefined {
  if (raw === null || raw === undefined) return undefined;
  // The model sometimes answers a field bare ("workModel": "Hybrid") instead
  // of as { value, confidence }. That is still the description's answer: it
  // was being dropped, which left a pasted Senior / Hybrid / Lisbon role with
  // only its salary filled (QA 18 Dec, finding 1a). A bare value counts as low
  // confidence.
  if (typeof raw !== "object" || Array.isArray(raw)) {
    const bare = coerce(raw);
    return bare === null ? undefined : { value: bare, confidence: "low" };
  }
  const r = raw as Record<string, unknown>;
  const value = coerce(r["value"]);
  if (value === null) return undefined;
  return { value, confidence: confidenceOf(r["confidence"]) };
}

/** "Mid-Level", "on site", "FULL TIME" → "mid level", "on site", "full time". */
function vocabKey(v: unknown): string {
  return typeof v === "string" ? v.trim().toLowerCase().replace(/[\s_-]+/g, " ") : "";
}

/**
 * The words a model uses for the product's vocabularies, folded onto them.
 * Exact phrases only: "work-from-anywhere" or "freelance-ish" are still refused.
 */
const SENIORITY_WORDS: Record<string, BlueprintSeniority> = {
  intern: "intern", internship: "intern",
  junior: "junior", jr: "junior", "entry level": "junior", entry: "junior", graduate: "junior",
  mid: "mid", "mid level": "mid", midlevel: "mid", intermediate: "mid",
  senior: "senior", sr: "senior",
  lead: "lead", "team lead": "lead", "tech lead": "lead",
  principal: "principal", staff: "principal",
  director: "director", head: "director", "head of": "director",
  executive: "executive", "c level": "executive", vp: "executive", "vice president": "executive", chief: "executive",
};
const WORK_MODEL_WORDS: Record<string, (typeof WORK_MODELS)[number]> = {
  remote: "remote", "fully remote": "remote", "remote first": "remote",
  hybrid: "hybrid",
  onsite: "onsite", "on site": "onsite", "in office": "onsite", office: "onsite", "office based": "onsite", "in person": "onsite",
};
const EMPLOYMENT_WORDS: Record<string, BlueprintEmployment> = {
  "full time": "full_time", fulltime: "full_time",
  "part time": "part_time", parttime: "part_time",
  contract: "contract", contractor: "contract", freelance: "contract", "fixed term": "contract",
  temporary: "temporary", temp: "temporary",
  internship: "internship", intern: "internship",
};
const PERIOD_WORDS: Record<string, string> = {
  year: "year", yearly: "year", annual: "year", annually: "year", "per year": "year", annum: "year", "per annum": "year",
  month: "month", monthly: "month", "per month": "month",
  hour: "hour", hourly: "hour", "per hour": "hour",
};
const CURRENCY_SYMBOLS: Record<string, string> = { "€": "EUR", "£": "GBP", "r$": "BRL" };

function fromWords<T extends string>(words: Record<string, T>, allowed: readonly string[]) {
  return (v: unknown): T | null => {
    if (typeof v === "string" && allowed.includes(v)) return v as T;
    return words[vocabKey(v)] ?? null;
  };
}

const NOT_STATED = /^(not stated|unknown|n\/?a|none|null|undefined|-+|<[^>]*>|\.\.\.)$/i;

function asText(max: number) {
  return (v: unknown): string | null => {
    if (typeof v !== "string") return null;
    const s = v.trim();
    if (!s || NOT_STATED.test(s) || s.length > max) return null;
    return s;
  };
}

function asNumber(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[^\d.]/g, ""));
  // A salary of 0 is not a salary, and anything past eight figures is a parse
  // artefact (a phone number, a postcode, a year run together).
  if (!Number.isFinite(n) || n <= 0 || n > 100_000_000) return null;
  // Cents survive: £12.50 an hour is not £13 an hour.
  return Math.round(n * 100) / 100;
}

function asBool(v: unknown): boolean | null {
  if (typeof v === "boolean") return v;
  if (v === "true") return true;
  if (v === "false") return false;
  return null;
}

function asStringList(max: number) {
  return (v: unknown): string[] | null => {
    if (!Array.isArray(v)) return null;
    const out = v
      .map((x) => (typeof x === "string" ? x.trim() : ""))
      .filter((x) => x.length > 2 && x.length <= max)
      .slice(0, 8);
    return out.length ? out : null;
  };
}

/** An ISO date the wizard's date input can hold, or nothing. */
function asIsoDate(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const t = Date.parse(s);
  return Number.isFinite(t) ? s : null;
}

const MAX_SUGGESTIONS = 12;

/** Keeps only well-formed, de-duplicated, length-legal requirements. */
/** "must-have", "Must have", "required" → must_have; "preferred", "bonus" → nice_to_have. */
const TAG_WORDS: Record<string, RequirementTag> = {
  "must have": "must_have", musthave: "must_have", must: "must_have", required: "must_have", requirement: "must_have", essential: "must_have",
  "nice to have": "nice_to_have", nicetohave: "nice_to_have", nice: "nice_to_have", preferred: "nice_to_have", bonus: "nice_to_have", desirable: "nice_to_have", plus: "nice_to_have",
  trainable: "trainable", "can be trained": "trainable",
};

function tagOf(raw: unknown): RequirementTag | null {
  if (isOneOf(REQUIREMENT_TAGS, raw)) return raw;
  return TAG_WORDS[vocabKey(raw)] ?? null;
}

export function cleanRequirements(raw: unknown): BlueprintRequirement[] {
  // { "must_have": ["…"], "nice_to_have": ["…"] } is the same answer grouped.
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const grouped: unknown[] = [];
    for (const [tag, list] of Object.entries(raw as Record<string, unknown>)) {
      if (!Array.isArray(list)) continue;
      for (const text of list) if (typeof text === "string") grouped.push({ text, tag });
    }
    raw = grouped;
  }
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: BlueprintRequirement[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const text = String((entry as Record<string, unknown>)["text"] ?? "")
      .replace(/^[-•*\s]+/, "")
      .trim();
    const tag = tagOf((entry as Record<string, unknown>)["tag"]);
    if (text.length < MIN_REQUIREMENT_CHARS || text.length > MAX_REQUIREMENT_CHARS) continue;
    if (!tag || NOT_STATED.test(text)) continue;
    const key = normalizeRequirementKey(text);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ text, tag: tag as RequirementTag });
    if (out.length >= MAX_SUGGESTIONS) break;
  }
  return out;
}

/**
 * Turns the model's raw reply into a blueprint we are willing to show.
 *
 * Anything unrecognised is dropped rather than guessed at. A missing field is
 * a field the client fills in themselves — which is exactly what happens today
 * — so dropping is always safe, and inventing never is.
 */
export function cleanBlueprint(raw: unknown): JdBlueprint {
  if (!raw || typeof raw !== "object") return {};
  const r = raw as Record<string, unknown>;

  const salaryMin = field(r["salaryMin"], asNumber);
  const salaryMax = field(r["salaryMax"], asNumber);

  const out: JdBlueprint = {
    title: field(r["title"], asText(160)),
    seniority: field(r["seniority"], fromWords(SENIORITY_WORDS, BLUEPRINT_SENIORITY)),
    location: field(r["location"], asText(160)),
    workModel: field(r["workModel"], fromWords(WORK_MODEL_WORDS, WORK_MODELS)),
    employmentType: field(r["employmentType"], fromWords(EMPLOYMENT_WORDS, BLUEPRINT_EMPLOYMENT)),
    salaryMin,
    salaryMax,
    currency: field(r["currency"], (v) => {
      const raw = typeof v === "string" ? v.trim() : v;
      const code = typeof raw === "string" ? (CURRENCY_SYMBOLS[raw.toLowerCase()] ?? raw.toUpperCase()) : raw;
      return isOneOf(COMP_CURRENCIES, code) ? String(code) : null;
    }),
    compensationPeriod: field(r["compensationPeriod"], (v) =>
      isOneOf(COMP_PERIODS, v) ? v : (PERIOD_WORDS[vocabKey(v)] ?? null),
    ),
    team: field(r["team"], asText(120)),
    reportingLine: field(r["reportingLine"], asText(120)),
    targetStartDate: field(r["targetStartDate"], asIsoDate),
    requiresExistingWorkAuth: field(r["requiresExistingWorkAuth"], asBool),
    screeningQuestions: field(r["screeningQuestions"], asStringList(240)),
  };

  // A range that runs backwards is a misread, not a range. Drop both rather
  // than show the client a minimum above the maximum.
  if (salaryMin && salaryMax && salaryMin.value > salaryMax.value) {
    delete out.salaryMin;
    delete out.salaryMax;
  }

  for (const k of Object.keys(out) as (keyof JdBlueprint)[]) {
    if (out[k] === undefined) delete out[k];
  }
  return out;
}

/** Field keys a blueprint can fill, in the order the review screen shows them. */
export const BLUEPRINT_FIELD_ORDER: (keyof JdBlueprint)[] = [
  "title",
  "seniority",
  "location",
  "workModel",
  "employmentType",
  "salaryMin",
  "salaryMax",
  "currency",
  "compensationPeriod",
  "team",
  "reportingLine",
  "targetStartDate",
  "requiresExistingWorkAuth",
  "screeningQuestions",
];

/** How many fields the reader actually filled. Drives the "we read N fields" line. */
export function blueprintFieldCount(b: JdBlueprint): number {
  return BLUEPRINT_FIELD_ORDER.filter((k) => b[k] !== undefined).length;
}
