/**
 * The facts a job description states so plainly that no model is needed to
 * read them (QA 18 Dec, finding 1a).
 *
 * A pasted description that said "Senior", "Hybrid, 3 days a week in our
 * Lisbon office", "EUR 55–70k" and "Must-haves: …; …; …; …" came back with
 * only the salary filled: the model read returned little, and the instant
 * reader (jd-quick-read) only trusts LABELLED lines and bullet sections, so a
 * description written as running prose gave it nothing either.
 *
 * This is the last safety net, run on every read: it fills only what the
 * model and the instant reader left empty, and only from phrases that cannot
 * mean anything else —
 *  - seniority: the title's own words, else "a Senior <role>" in the text;
 *  - work arrangement: "hybrid", "remote" or "on-site" named on their own
 *    (hybrid wins, because a hybrid role always talks about office and home);
 *  - office days: "3 days a week in the office", "Hybrid (3 days…)";
 *  - location: "Location: Lisbon, Portugal" anywhere in a line, "based in X",
 *    "our Lisbon office", or "in Lisbon, Portugal" with a known country;
 *  - must-haves / nice-to-haves: an inline "Must-haves: a; b; c." list.
 *
 * When two readings disagree the answer is nothing. Pure and bounded: every
 * regex is anchored on a short keyword and reads a fixed window after it.
 */
import { hasRoleNoun, normalizeJdText, seniorityFromPhrase } from "@/lib/jd-quick-read";
import type { BlueprintSeniority } from "@/lib/jd-blueprint";
import { MAX_REQUIREMENT_CHARS, MIN_REQUIREMENT_CHARS } from "@/lib/express-intake-schema";

export type ObviousFacts = {
  seniority?: BlueprintSeniority;
  workModel?: "remote" | "hybrid" | "onsite";
  onsiteDays?: number;
  location?: string;
  mustHaves?: string[];
  niceToHaves?: string[];
};

const MAX_SCAN = 30_000;
const MAX_ITEMS = 8;

/* --------------------------------------------------------------- seniority */

const LEVEL_WORD = /\b(Senior|senior|Sr\.?|Junior|junior|Jr\.?|Lead|Principal|principal|Staff|Head of|Director|Intern|Mid-level|mid-level|Mid-Level|Entry-level|entry-level|Entry-Level)\s+((?:[A-Za-z/&+-]+\s+){0,3}[A-Za-z/&+-]+)/g;

function seniorityInText(text: string): BlueprintSeniority | undefined {
  const found = new Set<BlueprintSeniority>();
  LEVEL_WORD.lastIndex = 0;
  let m: RegExpExecArray | null;
  let guard = 0;
  while ((m = LEVEL_WORD.exec(text)) && guard++ < 60) {
    const level = m[1]!;
    const rest = m[2]!;
    // "Senior Product Designer": a role noun within four words of the level.
    const words = rest.split(/\s+/);
    let phrase = "";
    for (const w of words) {
      phrase = phrase ? `${phrase} ${w}` : w;
      if (hasRoleNoun(w)) break;
    }
    if (!hasRoleNoun(phrase)) continue;
    const s = seniorityFromPhrase(`${level === "Staff" ? "Principal" : level} ${phrase}`);
    if (s) found.add(s);
  }
  return found.size === 1 ? [...found][0] : undefined;
}

/* ------------------------------------------------------------ work model */

const NEGATED = /\b(?:not|no|non|never|isn't|is not|cannot|can't)\s+(?:a\s+|an\s+|the\s+|fully\s+)?$/i;

function mentioned(text: string, re: RegExp): boolean {
  const g = new RegExp(re.source, "gi");
  let m: RegExpExecArray | null;
  let guard = 0;
  while ((m = g.exec(text)) && guard++ < 40) {
    const before = text.slice(Math.max(0, m.index - 24), m.index);
    if (NEGATED.test(before)) continue;
    return true;
  }
  return false;
}

const HYBRID = /\bhybrid\b/;
// "remote teams", "remote-first company" describe the company, not this role.
const REMOTE = /\b(?:fully remote|100% remote|remote(?![- ](?:first|teams?|colleagues|friendly|workers|culture|tools?|offices?))|work from home)\b/;
const ONSITE = /\b(?:on[- ]?site|in[- ]office|office[- ]based|in person)\b(?! (?:days?|visits?|meetings?|events?))/;
const DAYS_IN_OFFICE =
  /\b([1-5]|one|two|three|four|five)\s*(?:x\s*)?days?\s*(?:a|per|each|every|\/)?\s*(?:week|wk)?\s*(?:in|at|from|on)\s+(?:the\s+|our\s+)?(?:[A-Z][a-z]+\s+)?(?:office|site|studio|hub|HQ)\b/i;
const HYBRID_DAYS = /\bhybrid\b[^.;\n]{0,12}?\b([1-5]|one|two|three|four|five)\s*(?:x\s*)?days?\b/i;
const OFFICE_DAYS_AFTER = /\b(?:in|at) the office\s+([1-5]|one|two|three|four|five)\s*days?\b/i;
// "work from the Lisbon office 3 days per week" (how the blueprint words it).
const OFFICE_THEN_DAYS =
  /\b(?:office|site|studio|hub|HQ)\s+([1-5]|one|two|three|four|five)\s*(?:x\s*)?days?\s*(?:a|per|each|every|\/)\s*(?:week|wk)\b/i;
const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };

/** Days a week in the office a text states ("3 days a week in the office"), 1–5. */
export function officeDaysIn(text: string): number | undefined {
  return daysIn(String(text ?? "").replace(/\s*\n\s*/g, " "));
}

function daysIn(text: string): number | undefined {
  const m =
    DAYS_IN_OFFICE.exec(text) ??
    HYBRID_DAYS.exec(text) ??
    OFFICE_DAYS_AFTER.exec(text) ??
    OFFICE_THEN_DAYS.exec(text);
  if (!m) return undefined;
  const raw = m[1]!.toLowerCase();
  const n = NUM[raw] ?? Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : undefined;
}

/* --------------------------------------------------------------- location */

const COUNTRIES = new Set([
  "Portugal", "Spain", "France", "Germany", "Italy", "Netherlands", "Belgium", "Ireland", "Austria", "Switzerland",
  "Poland", "Sweden", "Norway", "Denmark", "Finland", "Greece", "Czechia", "Czech Republic", "Romania", "Hungary",
  "Croatia", "Estonia", "Latvia", "Lithuania", "Luxembourg", "Malta", "Cyprus", "Slovakia", "Slovenia", "Bulgaria",
  "Serbia", "UK", "United Kingdom", "England", "Scotland", "Wales", "USA", "US", "United States", "Canada", "Mexico",
  "Brazil", "Brasil", "Argentina", "Chile", "Colombia", "Peru", "Uruguay", "Australia", "New Zealand", "India",
  "Singapore", "Japan", "China", "Hong Kong", "South Korea", "Israel", "UAE", "United Arab Emirates", "Saudi Arabia",
  "Qatar", "Egypt", "Morocco", "Nigeria", "Kenya", "South Africa", "Turkey", "Ukraine", "Philippines", "Vietnam",
  "Indonesia", "Malaysia", "Thailand", "España",
]);

// No full stop inside a place: "Portugal. This" is a sentence break, not a name.
const PLACE = "[A-Z][\\p{L}'’-]+(?:\\s(?:de\\s|do\\s|da\\s)?[A-Z][\\p{L}'’-]+){0,2}";
const NOT_PLACE =
  /^(?:Remote|Hybrid|On-site|Onsite|Office|English|Portuguese|Spanish|French|German|Figma|Sketch|Product|Engineering|Design|Sales|Marketing|Europe|EMEA|EU|The|Our|We|You|Monday|Friday|January|December)$/;

function cleanPlace(raw: string): string | null {
  let v = raw
    .replace(/\([^)]{0,60}\)/g, " ")
    .replace(/\b(?:hybrid|remote|on[- ]?site|in[- ]office|fully|or|and)\b.*$/i, " ")
    .replace(/\s+/g, " ")
    .replace(/[\s,;:|\-–—/]+$/g, "")
    .replace(/^[\s,;:|\-–—/]+/g, "")
    .trim();
  if (v.length < 2 || v.length > 60 || v.split(" ").length > 6) return null;
  if (!/^[A-Z\p{Lu}]/u.test(v)) return null;
  if (/\d{3,}|https?:|@/.test(v)) return null;
  const first = v.split(/[,\s]/)[0]!;
  if (NOT_PLACE.test(first)) return null;
  v = v.replace(/\.$/, "");
  return v;
}

function locationIn(text: string): string | undefined {
  const found: string[] = [];
  // 1) "Location: Lisbon, Portugal" anywhere in a line, not only at its start.
  const label = /\b(?:location|job location|work location|office location|based in|place of work)\s*[:：–—-]\s*([^.;\n|]{2,80})/gi;
  let m: RegExpExecArray | null;
  let guard = 0;
  while ((m = label.exec(text)) && guard++ < 10) {
    const p = cleanPlace(m[1]!);
    if (p) found.push(p);
  }
  if (found.length === 0) {
    // 2) "based in Lisbon", "office in Porto, Portugal", "our Lisbon office".
    const based = new RegExp(`\\b(?:based in|located in|office in|offices in|hub in|studio in)\\s+(${PLACE}(?:,\\s*${PLACE})?)`, "gu");
    guard = 0;
    while ((m = based.exec(text)) && guard++ < 10) {
      const p = cleanPlace(m[1]!);
      if (p) found.push(p);
    }
    const our = new RegExp(`\\bour (${PLACE}) (?:office|hub|studio|HQ|headquarters)\\b`, "gu");
    guard = 0;
    while ((m = our.exec(text)) && guard++ < 10) {
      const p = cleanPlace(m[1]!);
      if (p) found.push(p);
    }
    // 3) "in Lisbon, Portugal": only with a country we know, never "in Figma, Sketch".
    const inCity = new RegExp(`\\bin (${PLACE}),\\s*(${PLACE})`, "gu");
    guard = 0;
    while ((m = inCity.exec(text)) && guard++ < 20) {
      const country = m[2]!.replace(/\.$/, "");
      if (!COUNTRIES.has(country)) continue;
      const p = cleanPlace(`${m[1]}, ${country}`);
      if (p) found.push(p);
    }
  }
  if (found.length === 0) return undefined;
  // "Lisbon" and "Lisbon, Portugal" are one place; keep the fuller one.
  const sorted = [...new Set(found)].sort((a, b) => b.length - a.length);
  const best = sorted[0]!;
  const key = (s: string) => s.split(",")[0]!.trim().toLowerCase();
  if (sorted.some((p) => key(p) !== key(best))) return undefined;
  return best;
}

/* ------------------------------------------------------------ inline lists */

const MUST_LABEL = /\b(?:must[- ]haves?|must have|requirements|required skills|what you need|you will need|you'll need|you bring)\s*[:：]\s*/gi;
const NICE_LABEL = /\b(?:nice[- ]to[- ]haves?|nice to have|bonus points|bonus|preferred|desirable|a plus)\s*[:：]\s*/gi;
const NEXT_LABEL =
  /\b(?:nice[- ]to[- ]haves?|nice to have|bonus points|bonus|preferred|desirable|must[- ]haves?|must have|requirements|responsibilities|what you(?:'ll| will) do|you will|you'll|we offer|benefits|perks|about (?:us|the role|you)|salary|location)\s*[:：]?/i;

function tidyItem(raw: string): string | null {
  let s = raw
    .replace(/^[\s•●▪■◦*+–—-]+/, "")
    .replace(/^(?:and|or)\s+/i, "")
    .replace(/[\s;,.:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length < MIN_REQUIREMENT_CHARS || s.length > MAX_REQUIREMENT_CHARS) return null;
  if (!/[A-Za-zÀ-ÿ]{2}/.test(s)) return null;
  s = s.charAt(0).toUpperCase() + s.slice(1);
  return s;
}

function listAfter(text: string, label: RegExp): string[] | undefined {
  const g = new RegExp(label.source, "gi");
  const m = g.exec(text);
  if (!m) return undefined;
  let body = text.slice(m.index + m[0].length, m.index + m[0].length + 1200);
  // Bulleted lines under the label: the instant reader's job, but read here
  // too when it sits mid-paragraph.
  const lines = body.split("\n");
  const bulletLines: string[] = [];
  if (!lines[0]!.trim()) {
    for (const ln of lines.slice(1)) {
      if (!ln.trim()) {
        if (bulletLines.length) break;
        continue;
      }
      if (!/^\s*(?:[•●▪■◦*+–—-]|\d{1,2}[.)])\s+/.test(ln)) break;
      bulletLines.push(ln);
    }
  }
  if (bulletLines.length) {
    const items = bulletLines.map(tidyItem).filter((x): x is string => !!x);
    return items.length ? items.slice(0, MAX_ITEMS) : undefined;
  }
  // Inline: up to the next label, the end of the paragraph, or the end of the sentence.
  body = lines[0]!;
  const next = NEXT_LABEL.exec(body);
  if (next && next.index > 0) body = body.slice(0, next.index);
  const stop = /\.(?:\s+(?=[A-Z])|\s*$)/.exec(body);
  if (stop) body = body.slice(0, stop.index);
  let parts = body.split(/\s*;\s*/);
  if (parts.length === 1) {
    const commas = body.split(/\s*,\s*(?:and\s+)?/);
    if (commas.length >= 3 && commas.every((c) => c.length <= 48)) parts = commas;
  }
  const items = parts.map(tidyItem).filter((x): x is string => !!x);
  return items.length ? items.slice(0, MAX_ITEMS) : undefined;
}

/* -------------------------------------------------------------------- main */

/**
 * Reads the plain facts out of a job description. `title` is the role title
 * (typed or read); its own words decide the seniority before the text does.
 */
export function readObviousFacts(rawText: string, title?: string | null): ObviousFacts {
  try {
    const text = normalizeJdText(String(rawText ?? "")).slice(0, MAX_SCAN);
    const out: ObviousFacts = {};
    if (!text && !title) return out;

    const fromTitle = title ? seniorityFromPhrase(title) : null;
    const seniority = fromTitle ?? seniorityInText(text);
    if (seniority) out.seniority = seniority;

    const flat = text.replace(/\s*\n\s*/g, " ");
    const hybrid = mentioned(flat, HYBRID);
    const remote = mentioned(flat, REMOTE);
    const onsite = mentioned(flat, ONSITE);
    const days = daysIn(flat);
    if (hybrid) out.workModel = "hybrid";
    else if (remote && !onsite && !days) out.workModel = "remote";
    else if (onsite && !remote && !days) out.workModel = "onsite";
    else if (days && days < 5 && !/\bfully remote\b/i.test(flat)) out.workModel = "hybrid";
    if (days && out.workModel === "hybrid") out.onsiteDays = days;

    const location = locationIn(text);
    if (location) out.location = location;

    const must = listAfter(text, MUST_LABEL);
    if (must) out.mustHaves = must;
    const nice = listAfter(text, NICE_LABEL);
    if (nice) out.niceToHaves = nice;
    return out;
  } catch {
    // A safety net must never be the reason a read fails.
    return {};
  }
}
