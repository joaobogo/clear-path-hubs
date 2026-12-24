/**
 * Wave 5 live QA · which passage the "Why this score" card may quote.
 *
 * The engine stores fixed-width CV windows (about 160 characters) around a
 * matched keyword, then trims them. The trimmed text often no longer holds
 * the keyword ("…billing in Postgres, shipping 40 migrations without a
 * rollback." under row-level security), starts mid-sentence ("2023 - our QA
 * engineer owns those suites. - Beacon…") or carries CV layout ("Engineer -
 * Marfim Software, Lisbon Mar 2018 - May 2024 - Led…").
 *
 * So a quote is chosen per requirement, from the passages tied to it, one
 * sentence at a time:
 *  - the sentence must speak to the requirement (same relevance test every
 *    client surface uses);
 *  - headings and job/date header lines are removed, never reworded;
 *  - a whole sentence beats a cut one; a cut one is marked with "…";
 *  - nothing is ever paraphrased, completed or invented. With no sentence
 *    that qualifies, the card shows no quote at all.
 */
import type { RequirementRow } from "@/lib/client-fit-presentation";
import { passageSupportsRequirement } from "@/lib/client/evidence-relevance";
import { isKeywordRun, renderQuote } from "@/lib/evidence/quote-hygiene";

export type PassageItem = RequirementRow["evidence"][number];

/** CV section headings, as the CV parser emits them (upper case). */
const HEADINGS = [
  "SUMMARY",
  "PROFILE",
  "ABOUT ME",
  "ABOUT",
  "CORE SKILLS",
  "KEY SKILLS",
  "TECHNICAL SKILLS",
  "SKILLS",
  "WORK EXPERIENCE",
  "PROFESSIONAL EXPERIENCE",
  "PROFESSIONAL HISTORY",
  "EMPLOYMENT HISTORY",
  "EXPERIENCE",
  "HISTORY",
  "EDUCATION",
  "CERTIFICATIONS",
  "LANGUAGES",
  "SELECTED WORK",
  "PROJECTS",
  "INTERESTS",
  "ACHIEVEMENTS",
];
const HEADING_WORDS = [...new Set(HEADINGS.flatMap((h) => h.split(" ")))];

/** "SUMMARY", or the cut tail of one at the start of a window ("NGUAGES", "TORY"). */
function isHeadingToken(t: string): boolean {
  return HEADING_WORDS.some((w) => w === t || (t.length >= 3 && w.length > t.length && w.endsWith(t)));
}

const MID_HEADING = new RegExp(`\\s(?:${HEADINGS.join("|")})(?:\\s+[-–]\\s+|\\s+)(?=[A-Z])`, "g");

const MON = "(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\\.?";
const YEAR = "(?:19|20)\\d{2}";
/** "… Lisbon Mar 2018 - May 2024 - " — a job header ahead of its first bullet. */
const JOB_HEADER = new RegExp(
  `^.*?\\b(?:${MON}\\s+)?${YEAR}\\s*[-–—]\\s*(?:Present|Current|Now|Today|(?:${MON}\\s+)?${YEAR})\\s+[-–—]\\s+`,
);
/** A job header with no bullet after it. */
const JOB_HEADER_ONLY = new RegExp(`\\b(?:${MON}\\s+)?${YEAR}\\s*[-–—]\\s*(?:Present|Current|Now|Today|(?:${MON}\\s+)?${YEAR})\\s*$`);

const SKILLS_LIST = /^(?:core|key|technical)?\s*skills\s*:/i;

/** A sentence that says the candidate has NOT done something. */
const NEGATION = /^(?:no|not|never|none)\b|\b(?:no|not|never)\s+(?:hands-on|direct|real|professional|commercial|production|experience|exposure)\b/i;

const ELLIPSIS_START = /^\s*(?:…|\.\.\.)\s*/;
const ELLIPSIS_END = /\s*(?:…|\.\.\.)\s*$/;

const OPENERS = new Set([
  "I", "I'm", "I've", "My", "We", "Our", "Led", "Built", "Wrote", "Ran", "Made", "Grew", "Cut", "Set", "Took",
  "Drove", "Won", "Own", "Owned", "Lead", "Build", "Write", "Run", "Maintain", "Design", "Designed", "Ship",
  "Shipped", "Joined", "Moved", "Introduced", "Created", "Developed", "Delivered", "Managed", "Implemented",
  "Over", "Since", "Nine", "Eight", "Seven", "Six", "Five", "Four", "Three", "Two", "Ten", "Eleven", "Twelve",
]);

/** Does this read like the first words of a CV sentence or bullet? */
function looksLikeOpening(text: string): boolean {
  const first = text.split(/[\s,]+/)[0] ?? "";
  if (OPENERS.has(first)) return true;
  return /^[A-Z][a-z]+(?:ed|ing)$/.test(first);
}

export type Sentence = {
  text: string;
  /** Starts where the CV's sentence starts. */
  startClean: boolean;
  /** Ends where the CV's sentence ends. */
  endClean: boolean;
};

/** Split one stored passage into its sentences, layout removed. */
export function passageSentences(snippet: string, opensMid = false): Sentence[] {
  let s = String(snippet ?? "").replace(/\s+/g, " ").trim();
  if (!s) return [];
  let startMid = opensMid || ELLIPSIS_START.test(s) || /^[a-z0-9]/.test(s);
  s = s.replace(ELLIPSIS_START, "");
  const endMid = ELLIPSIS_END.test(s) || !/[.!?)"”]$/.test(s);
  s = s.replace(ELLIPSIS_END, "");

  // Leading heading ("SUMMARY ", "NGUAGES - ") — what follows starts a line.
  let knownStart = false;
  const lead = s.match(/^((?:[A-Z]{2,}\s+)+)(?:[-–]\s+)?/);
  if (lead) {
    const toks = lead[1].trim().split(/\s+/);
    if (toks.every(isHeadingToken)) {
      s = s.slice(lead[0].length);
      startMid = false;
      knownStart = true;
    }
  }
  if (/^[-–•]\s+/.test(s)) {
    s = s.replace(/^[-–•]\s+/, "");
    startMid = false;
    knownStart = true;
  }
  // A window that opens on a capital is not proof of a sentence start
  // ("Analytics is multi-tenant…", "Vitest and end-to-end…" are both tails).
  // Only an opening that reads like the start of a CV line counts.
  if (!startMid && !knownStart && !looksLikeOpening(s)) startMid = true;

  // Headings in the middle of a window ("(2023) LANGUAGES - Portuguese") break it.
  const blocks = s.replace(MID_HEADING, "\u0000").split("\u0000");
  const out: Sentence[] = [];
  blocks.forEach((block, bi) => {
    const parts = block.split(/(?<=[.!?])\s+(?=(?:[-–•]\s+)?["“(]?[A-Z0-9])/);
    parts.forEach((raw, pi) => {
      const first = bi === 0 && pi === 0;
      const last = bi === blocks.length - 1 && pi === parts.length - 1;
      let text = raw.trim();
      let startClean = first ? !startMid : true;
      if (/^[-–•]\s+/.test(text)) {
        text = text.replace(/^[-–•]\s+/, "");
        startClean = true;
      }
      const header = text.match(JOB_HEADER);
      if (header) {
        text = text.slice(header[0].length);
        startClean = true;
      }
      text = text.trim();
      if (!text) return;
      out.push({ text, startClean, endClean: last ? !endMid : true });
    });
  });
  return out;
}

function isLayoutJunk(text: string): boolean {
  if (SKILLS_LIST.test(text)) return true;
  if (JOB_HEADER_ONLY.test(text)) return true;
  if (isKeywordRun(text)) return true;
  return text.split(/\s+/).filter(Boolean).length < 5;
}

/**
 * A capitalised opening can still be a cut ("Analytics is multi-tenant…" is
 * the tail of "Beacon Analytics is…"). When another stored passage holds the
 * same words with more of the sentence in front, it was cut.
 */
function cutInOtherPassage(text: string, pool: readonly string[]): boolean {
  const probe = text.slice(0, 32);
  if (probe.length < 12) return false;
  for (const p of pool) {
    let at = p.indexOf(probe);
    while (at > 0) {
      const before = p.slice(0, at).trimEnd();
      const lastTok = before.split(/\s+/).pop() ?? "";
      const boundary =
        /[.!?:]$/.test(before) || /(?:^|\s)[-–•]$/.test(before) || (/^[A-Z]{2,}$/.test(lastTok) && isHeadingToken(lastTok));
      if (before && !boundary) return true;
      at = p.indexOf(probe, at + 1);
    }
  }
  return false;
}

/** The fullest safe text of a stored passage. */
const textOf = (e: PassageItem) => String(e.passage ?? e.snippet ?? "");

const squash = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export type QuotePick = { quote: string; source: string | null };

/** Where a window sits in its document: "cv:728-891" → ["cv", 728, 891]. */
type Span = readonly [kind: string, start: number, end: number];
type Window = Sentence & { span: Span | null };
type Candidate = Window & { source: string | null; order: number; tier: number };

function spanOf(location: unknown): Span | null {
  const raw =
    typeof location === "string"
      ? location
      : location && typeof location === "object" && typeof (location as { location?: unknown }).location === "string"
        ? String((location as { location: string }).location)
        : null;
  const m = raw?.match(/^([a-z_]+):(\d+)-(\d+)$/i);
  return m ? [m[1].toLowerCase(), Number(m[2]), Number(m[3])] : null;
}

/** Two windows of the same stretch of the same document. */
function sameStretch(a: Span | null, b: Span | null): boolean {
  return Boolean(a && b && a[0] === b[0] && a[1] < b[2] && b[1] < a[2]);
}

/** Run the shared hygiene (contact details, mojibake, link debris) over one sentence. */
function present(c: Candidate, pool: readonly string[]): string | null {
  const startClean = c.startClean && !cutInOtherPassage(c.text, pool);
  const safe = renderQuote(c.text).replace(ELLIPSIS_START, "").replace(ELLIPSIS_END, "");
  if (!safe) return null;
  // The hygiene pass may trim a sentence it judged cut; never show more than it kept.
  const keptWhole = safe === c.text;
  const opens = startClean && (keptWhole || c.text.startsWith(safe)) ? "" : "…";
  const closes = c.endClean && (keptWhole || c.text.endsWith(safe)) ? "" : "…";
  return `${opens}${safe}${closes}`;
}

const STOP = new Set([
  "and", "the", "for", "with", "from", "into", "including", "another", "other", "or", "of", "in", "to", "a",
  "an", "on", "at", "by", "experience", "practical", "strong", "comfortable", "years", "year", "ability",
]);
function subjectWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((w) => w.length >= 2 && !STOP.has(w));
}
/** How many of the requirement's own words the sentence uses (loose stems). */
function overlap(label: string, text: string): number {
  const have = subjectWords(text).map((w) => w.slice(0, 5));
  return [...new Set(subjectWords(label).map((w) => w.slice(0, 5)))].filter((w) => have.includes(w)).length;
}

/**
 * A sentence that names the requirement's concept first, then passages tied
 * to the requirement. Within a tier whole sentences come before cut ones,
 * then the sentence that says most about the requirement leads.
 */
function rankOf(c: Candidate, label: string, pool: readonly string[], strict: boolean): number {
  const whole = c.startClean && c.endClean && !cutInOtherPassage(c.text, pool);
  // A sentence that names the requirement's own concept in its own words
  // leads every tier: a CV sentence completed from the CV can carry a passing
  // word ("tenant billing", "modelling") for a requirement it is not about.
  const named = strict && !namesConcept(label, c.text) ? 10_000 : 0;
  // Within a tier a whole sentence beats a cut one; a cut one is the last resort.
  return named + c.tier * 1000 + (whole ? 0 : 500) - overlap(label, c.text) * 10;
}

/** Framing words: how well, never what. */
const FRAME = new Set([
  "experience", "experienced", "practical", "strong", "solid", "proven", "comfortable", "confident",
  "writing", "maintaining", "understanding", "knowledge", "familiarity", "exposure", "another", "similar",
  "including", "years", "year", "ability", "fluent", "spoken", "written",
]);
const SHORT_TERMS = new Set(["ui", "ux", "ai", "ml", "qa", "bi", "go", "c#", "c++", "llm", "sql", "aws", "css"]);

function conceptTokens(text: string): string[] {
  return phrases(text)
    .toLowerCase()
    .split(/[^a-z0-9+#-]+/)
    .map((t) => t.replace(/^-+|-+$/g, ""))
    .filter(Boolean);
}
const conceptNorm = (t: string) => t.replace(/-/g, "").replace(/(ing|ers|er|ies|ed|es|s)$/, "");

/**
 * Strict: the sentence uses the requirement's own concept words as words
 * (no substrings: "tenant" is not "multi-tenant"). One specific term, or two
 * shorter ones. Used to rank, never to reject, so synonyms the looser check
 * accepts (a Portuguese CV) can still be quoted when nothing better exists.
 */
function namesConcept(label: string, text: string): boolean {
  const terms = [
    ...new Set(
      conceptTokens(label)
        .filter((t) => !WEAK.has(t) && !FRAME.has(t) && (t.length >= 3 || SHORT_TERMS.has(t)))
        .map(conceptNorm),
    ),
  ].filter(Boolean);
  if (terms.length === 0) return true;
  const have = conceptTokens(text).map(conceptNorm);
  const hits = terms.filter((t) =>
    have.some((w) => w === t || (t.length >= 4 && w.startsWith(t) && w.length - t.length <= 4)),
  );
  return hits.some((t) => t.length >= 6 || SHORT_TERMS.has(t)) || hits.length >= 2;
}

/**
 * The engine keeps several overlapping windows of the same CV span. When the
 * chosen sentence is cut, another window of the same record may hold the
 * rest of it: "…shipping 40 migrations" + "billing in Postgres, shipping 40
 * migrations without a rollback." The two are joined only on an exact shared
 * run of at least MIN_OVERLAP characters starting at a word, and only when
 * the two windows' stored character ranges overlap in the same document, so
 * the result is the CV's own sentence, never a stitched guess.
 */
const MIN_OVERLAP = 14;

function extendEnd(text: string, span: Span | null, others: readonly Window[]): { text: string; endClean: boolean; span: Span | null } | null {
  for (let k = Math.min(text.length, 80); k >= MIN_OVERLAP; k--) {
    const tail = text.slice(-k);
    if (!/^\S/.test(tail) || (k < text.length && /\S/.test(text[text.length - k - 1]))) continue;
    for (const o of others) {
      if (!sameStretch(span, o.span)) continue;
      const at = o.text.indexOf(tail);
      if (at < 0 || at + k >= o.text.length) continue;
      return { text: text + o.text.slice(at + k), endClean: o.endClean, span: o.span };
    }
  }
  return null;
}

function extendStart(text: string, span: Span | null, others: readonly Window[]): { text: string; startClean: boolean; span: Span | null } | null {
  for (let k = Math.min(text.length, 80); k >= MIN_OVERLAP; k--) {
    const head = text.slice(0, k);
    if (!/\S$/.test(head) || (k < text.length && /\S/.test(text[k]))) continue;
    for (const o of others) {
      if (!sameStretch(span, o.span)) continue;
      const at = o.text.indexOf(head);
      if (at <= 0) continue;
      return { text: o.text.slice(0, at) + text, startClean: o.startClean, span: o.span };
    }
  }
  return null;
}

/** Complete a cut sentence from the record's other windows, where they hold it. */
function expand(c: Candidate, others: readonly Window[]): Candidate {
  let out = c;
  for (let i = 0; i < 3 && !out.endClean; i++) {
    const next = extendEnd(out.text, out.span, others);
    if (!next) break;
    out = { ...out, ...next };
  }
  for (let i = 0; i < 3 && !out.startClean; i++) {
    const next = extendStart(out.text, out.span, others);
    if (!next) break;
    out = { ...out, ...next };
  }
  return out;
}

/**
 * Everyday words a requirement uses around its subject. Sharing them is not
 * support: "own", "end" and "shipped" fit a sentence about mentoring an
 * intern as well as one about owning features end to end.
 */
const WEAK = new Set([
  "own", "owns", "owned", "owning", "owner", "ownership",
  "end", "ends", "ship", "ships", "shipped", "shipping",
  "work", "works", "worked", "working", "deliver", "delivers", "delivered", "delivering",
  "build", "builds", "built", "building", "make", "makes", "made", "making",
  "take", "takes", "took", "run", "runs", "ran", "running", "help", "helps", "helped", "use", "used", "using",
  "from", "to", "the", "and", "or", "of", "a", "an", "in", "on", "with", "for",
]);

/** "end to end" is one concept; read both spellings the same way. */
function phrases(text: string): string {
  return text.replace(/\bend[\s-]+to[\s-]+end\b/gi, "end-to-end");
}

/** The requirement with its everyday words removed: what a quote must speak to. */
function conceptLabel(label: string): string {
  return phrases(label)
    .split(/\s+/)
    .filter((w) => !WEAK.has(w.toLowerCase().replace(/[^a-z-]/g, "")))
    .join(" ");
}

export type PickMode = "support" | "contradict";

/**
 * The best quotable sentence for one requirement, or null.
 *
 * `own` are the passages the record ties to this requirement (its row);
 * `others` every other passage in the same record, used only for a sentence
 * that names the requirement's own subject. In "support" mode a sentence that
 * says the candidate has not done it is never used; in "contradict" mode a
 * passage from another requirement is used only when it says exactly that.
 */
export function pickQuote(input: {
  label: string;
  own: readonly PassageItem[];
  contradictions?: readonly PassageItem[];
  others?: readonly PassageItem[];
  mode: PickMode;
  sourceOf: (raw: string | null | undefined) => string | null;
}): QuotePick | null {
  const { label, mode } = input;
  const pool = [...input.own, ...(input.contradictions ?? []), ...(input.others ?? [])].map(textOf);
  const cands: Candidate[] = [];
  let order = 0;
  const add = (items: readonly PassageItem[] | undefined, tier: number, accept: (s: Sentence, e: PassageItem) => boolean) => {
    for (const e of items ?? []) {
      for (const s of passageSentences(textOf(e), e.opens_mid === true)) {
        if (isLayoutJunk(s.text)) continue;
        // The requirement read back to itself is not evidence for it.
        if (squash(s.text) === squash(label)) continue;
        if (!accept(s, e)) continue;
        // A cut sentence is only worth quoting when there is enough of it to read.
        if (!(s.startClean && s.endClean) && s.text.split(/\s+/).length < 6) continue;
        cands.push({ ...s, span: spanOf(e.location ?? e.source), source: input.sourceOf(e.source), order: order++, tier });
      }
    }
  };
  const relevant = (s: Sentence) => passageSupportsRequirement(s.text, label);
  // Support needs the requirement's own concept, not a shared everyday word:
  // "Paired weekly with an intern…; she shipped two pages on her own by the
  // end." shares "shipped", "own" and "end" with "owning features end to
  // end, from schema design to shipped UI" and says nothing about it.
  const concept = conceptLabel(label);
  const supports = (s: Sentence) => relevant(s) && passageSupportsRequirement(phrases(s.text), concept);
  const negative = (s: Sentence) => NEGATION.test(s.text);

  if (mode === "support") {
    add(input.own, 0, (s, e) => e.fit !== "rescued" && supports(s) && !negative(s));
    // Passages the record tags to other requirements: one pool, so the
    // sentence that names this requirement's subject best wins.
    add(input.own, 1, (s, e) => e.fit === "rescued" && supports(s) && !negative(s));
    add(input.others, 1, (s) => supports(s) && !negative(s));
    // The run's own quote for a requirement no keyword links it to (F19:
    // "Diagnosed and resolved… OAuth" for troubleshooting). Kept only when it
    // was not a keyword window: a window whose visible text lost the keyword
    // is a slice of something else. Rows without these facts (older reads)
    // are treated the same way.
    add(input.own, 3, (s, e) => e.fit !== "direct" && e.fit !== "rescued" && e.windowed !== true && !negative(s));
  } else {
    add(input.contradictions, 0, (s) => relevant(s));
    add(input.own, 1, (s, e) => e.fit !== "rescued" && relevant(s));
    add(input.own, 2, (s) => relevant(s) && negative(s));
    add(input.others, 3, (s) => relevant(s) && negative(s) && s.startClean && s.endClean);
  }

  const windows: Window[] = [...input.own, ...(input.contradictions ?? []), ...(input.others ?? [])].flatMap((e) =>
    passageSentences(textOf(e), e.opens_mid === true).map((s) => ({ ...s, span: spanOf(e.location ?? e.source) })),
  );
  const sorted = cands
    .map((c) => expand(c, windows))
    .map((c) => ({ c, r: rankOf(c, label, pool, mode === "support") }))
    .sort((a, b) => a.r - b.r || b.c.text.length - a.c.text.length || a.c.order - b.c.order);
  for (const { c } of sorted) {
    const quote = present(c, pool);
    if (quote) return { quote, source: c.source };
  }
  return null;
}
