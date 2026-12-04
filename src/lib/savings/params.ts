/**
 * /savings URL parameters.
 *
 * A shared savings link carries the four calculator values, an optional
 * "prepared for" company and contact name, and which stakeholder tab is open.
 * A bad value in a link is a bad LINK, never an error: every field here
 * coerces or is dropped, and a dropped field falls back to the calculator
 * default. Nothing in this file throws.
 *
 *   pos     positions open at once      RANGES.positions
 *   hires   hires in the period         RANGES.hires
 *   salary  average salary, USD         RANGES.salary (snapped to its step)
 *   fee     agency fee, % of salary     RANGES.agencyPct
 *   for     company the page is prepared for (plain text, capped)
 *   name    contact name (plain text, capped)
 *   who     the stakeholder tab
 */
import { RANGES, type ComparatorValues } from "@/components/marketing/agency-comparator";

export const SAVINGS_WHO = ["finance", "hiring-manager", "hr", "candidates", "leadership"] as const;
export type SavingsWho = (typeof SAVINGS_WHO)[number];

export type SavingsSearch = {
  pos?: number;
  hires?: number;
  salary?: number;
  fee?: number;
  for?: string;
  name?: string;
  who?: SavingsWho;
};

/** Longest company label and contact name a link may carry. */
export const LABEL_MAX = { for: 60, name: 40 } as const;

type Range = { min: number; max: number; step: number };

/**
 * A number from a URL value, clamped into the range and snapped to its step
 * from the minimum. Arrays, empty strings, NaN and Infinity give undefined.
 */
export function clampSnap(raw: unknown, range: Range): number | undefined {
  if (Array.isArray(raw) || raw === null || raw === undefined || typeof raw === "boolean") return undefined;
  if (typeof raw === "string" && raw.trim() === "") return undefined;
  const n = typeof raw === "number" ? raw : Number(String(raw).replace(/,/g, ""));
  if (!Number.isFinite(n)) return undefined;
  const clamped = Math.min(range.max, Math.max(range.min, n));
  const snapped = range.min + Math.round((clamped - range.min) / range.step) * range.step;
  return Math.min(range.max, Math.max(range.min, snapped));
}

const TAG = /<[^>]*>?/g;
const URLISH = /\b(?:https?:\/\/|www\.)\S*/gi;
const DOMAINISH = /\b\S+\.(?:com|net|org|io|co|ai|app|dev|info|biz|me|ly)\b\S*/gi;
const PICTOGRAPH = /[\p{Extended_Pictographic}\p{Emoji_Modifier}‍️]/gu;
/** Letters (any script), digits, spaces and the punctuation names use. */
const DISALLOWED = /[^\p{L}\p{M}\p{N} &.,'’()-]/gu;

/**
 * Plain text for a label a stranger can put in a link: no markup, no links,
 * no emoji, collapsed whitespace, capped. Empty after cleaning gives undefined.
 */
export function sanitizeLabel(raw: unknown, max: number): string | undefined {
  if (typeof raw !== "string") return undefined;
  const cleaned = raw
    .replace(TAG, " ")
    .replace(URLISH, " ")
    .replace(DOMAINISH, " ")
    .replace(PICTOGRAPH, "")
    .replace(DISALLOWED, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
  return cleaned.length > 0 ? cleaned : undefined;
}

/** The validated search object for the four values, two labels and the tab; nothing throws. */
export function parseSavingsSearch(raw: Record<string, unknown>): SavingsSearch {
  // Every key is present, undefined when invalid: the router spreads the raw
  // query under the validated one, so a key left out would let "?pos=abc"
  // through as the string "abc".
  const out: SavingsSearch = {
    pos: undefined,
    hires: undefined,
    salary: undefined,
    fee: undefined,
    for: undefined,
    name: undefined,
    who: undefined,
  };
  const src = raw ?? {};
  const pos = clampSnap(src.pos, RANGES.positions);
  const hires = clampSnap(src.hires, RANGES.hires);
  const salary = clampSnap(src.salary, RANGES.salary);
  const fee = clampSnap(src.fee, RANGES.agencyPct);
  const forLabel = sanitizeLabel(src.for, LABEL_MAX.for);
  const name = sanitizeLabel(src.name, LABEL_MAX.name);
  if (pos !== undefined) out.pos = pos;
  if (hires !== undefined) out.hires = hires;
  if (salary !== undefined) out.salary = salary;
  if (fee !== undefined) out.fee = fee;
  if (forLabel) out.for = forLabel;
  if (name) out.name = name;
  if (typeof src.who === "string" && (SAVINGS_WHO as readonly string[]).includes(src.who)) {
    out.who = src.who as SavingsWho;
  }
  return out;
}

/** Calculator values as the four URL fields. */
export function toSavingsSearch(values: ComparatorValues): Pick<SavingsSearch, "pos" | "hires" | "salary" | "fee"> {
  return { pos: values.positions, hires: values.hires, salary: values.salary, fee: values.agencyPct };
}

/** The calculator's starting values from a parsed search (missing fields stay undefined). */
export function initialValuesFrom(search: SavingsSearch): Partial<ComparatorValues> {
  const out: Partial<ComparatorValues> = {};
  if (search.pos !== undefined) out.positions = search.pos;
  if (search.hires !== undefined) out.hires = search.hires;
  if (search.salary !== undefined) out.salary = search.salary;
  if (search.fee !== undefined) out.agencyPct = search.fee;
  return out;
}

/** True when the link carries anything that personalises the page. */
export function hasSavingsParams(search: SavingsSearch): boolean {
  return (["pos", "hires", "salary", "fee", "for", "name", "who"] as const).some(
    (k) => search[k] !== undefined,
  );
}

/** "Prepared for Sarah at Acme", "Prepared for Acme", "Prepared for Sarah", or null. */
export function preparedForLine(search: Pick<SavingsSearch, "for" | "name">): string | null {
  if (search.name && search.for) return `Prepared for ${search.name} at ${search.for}`;
  if (search.for) return `Prepared for ${search.for}`;
  if (search.name) return `Prepared for ${search.name}`;
  return null;
}

/** The share URL: the four values plus any labels. Never the tab, never anything else. */
export function savingsShareUrl(
  origin: string,
  values: ComparatorValues,
  labels: Pick<SavingsSearch, "for" | "name">,
): string {
  const q = new URLSearchParams();
  const v = toSavingsSearch(values);
  q.set("pos", String(v.pos));
  q.set("hires", String(v.hires));
  q.set("salary", String(v.salary));
  q.set("fee", String(v.fee));
  if (labels.for) q.set("for", labels.for);
  if (labels.name) q.set("name", labels.name);
  return `${origin}/savings?${q.toString()}`;
}
