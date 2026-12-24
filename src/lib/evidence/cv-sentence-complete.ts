/**
 * Wave 5 live QA · complete a stored CV window to its sentence, from the CV.
 *
 * The scoring engine stores fixed-width windows (~160 characters) of the CV,
 * so the "Why this score" card quoted "…shipping 40 migrations…" and
 * "…Vitest and end-to-end in Playwright…" although the CV holds the whole
 * sentence. On the server, where the candidate's parsed CV text can be read,
 * a window is extended to the CV's own sentence boundaries:
 *
 *  - only when the window's visible text occurs in the CV exactly (whitespace
 *    aside); a window that does not match is returned unchanged;
 *  - only up to the nearest sentence boundary each way (". ", a line break or
 *    a "- " bullet), and never past a CV section heading or anything that
 *    looks like contact details;
 *  - never more than MAX_EXTEND characters each way.
 *
 * The result is a piece of the CV, word for word. Nothing is reworded or
 * invented. Contact scrubbing still runs downstream on every quote.
 */

const MAX_EXTEND = 300;
const MIN_CORE = 20;

const ELLIPSIS_START = /^\s*(?:…|\.\.\.)\s*/;
const ELLIPSIS_END = /\s*(?:…|\.\.\.)\s*$/;

/** CV section headings (the CV parser emits them in upper case). */
const HEADING =
  /\b(?:SUMMARY|PROFILE|ABOUT(?: ME)?|(?:CORE |KEY |TECHNICAL )?SKILLS|(?:WORK |PROFESSIONAL )?EXPERIENCE|PROFESSIONAL HISTORY|EMPLOYMENT HISTORY|HISTORY|EDUCATION|CERTIFICATIONS|LANGUAGES|SELECTED WORK|PROJECTS|INTERESTS|ACHIEVEMENTS|CONTACT|REFERENCES)\b/;
/** E-mail, link or phone: never pulled into a quote by an extension. */
const CONTACTISH = /@|https?:|www\.|linkedin|\+\d|\(\d{2,}\)|\d{3}[\s.-]\d{3}[\s.-]\d{3}/i;

type Normalized = { text: string; nl: boolean[]; raw: number[] };

/** Collapse whitespace; remember which spaces were line breaks and where each character came from. */
function normalize(raw: string): Normalized {
  let text = "";
  const nl: boolean[] = [];
  const map: number[] = [];
  let i = 0;
  while (i < raw.length) {
    if (/\s/.test(raw[i])) {
      let j = i;
      let br = false;
      while (j < raw.length && /\s/.test(raw[j])) {
        if (raw[j] === "\n" || raw[j] === "\r") br = true;
        j++;
      }
      if (text.length > 0 && j < raw.length) {
        text += " ";
        nl.push(br);
        map.push(i);
      }
      i = j;
    } else {
      text += raw[i];
      nl.push(false);
      map.push(i);
      i++;
    }
  }
  return { text, nl, raw: map };
}

/** A sentence can start at p. */
function startsAt(n: Normalized, p: number): boolean {
  if (p <= 0) return true;
  const t = n.text;
  if (t[p - 1] !== " ") return false;
  if (n.nl[p - 1]) return true;
  if (!/[A-Z0-9"“(]/.test(t[p] ?? "")) return false;
  const before = t.slice(Math.max(0, p - 4), p - 1);
  if (/[.!?]["”')]?$/.test(before)) return true;
  // "- Maintain…", "• Built…": a bullet.
  return /(?:^|\s)[-–•]$/.test(before);
}

/** A sentence can end just before q. */
function endsAt(n: Normalized, q: number): boolean {
  const t = n.text;
  if (q >= t.length) return true;
  if (t[q] !== " ") return false;
  if (n.nl[q]) return true;
  const before = t.slice(Math.max(0, q - 2), q);
  if (/[.!?]["”')]?$/.test(before)) return true;
  // The next bullet starts ("… migrations - Built…").
  return /^ [-–•] [A-Z0-9]/.test(t.slice(q, q + 4));
}

function spanStart(location: string | null | undefined): number | null {
  const m = typeof location === "string" ? location.match(/^[a-z_]+:(\d+)-(\d+)$/i) : null;
  return m ? Number(m[1]) : null;
}

/** One CV is normalised once per request, not once per window. */
const cache = new Map<string, Normalized>();
function normalizedCv(cv: string): Normalized {
  let n = cache.get(cv);
  if (!n) {
    if (cache.size >= 8) cache.clear();
    n = normalize(cv);
    cache.set(cv, n);
  }
  return n;
}

/**
 * The stored window, completed to whole sentences from the CV where the CV
 * holds them; otherwise the window as stored.
 */
export function completeFromCv(
  snippet: string,
  location: string | null | undefined,
  cvText: string | null | undefined,
): string {
  if (!snippet || !cvText) return snippet;
  const core = snippet.replace(ELLIPSIS_START, "").replace(ELLIPSIS_END, "").replace(/\s+/g, " ").trim();
  if (core.length < MIN_CORE) return snippet;
  const n = normalizedCv(cvText);

  // Every place the window's text occurs; the one nearest the stored offset wins.
  const hint = spanStart(location);
  let at = -1;
  for (let i = n.text.indexOf(core); i >= 0; i = n.text.indexOf(core, i + 1)) {
    if (at < 0 || (hint != null && Math.abs(n.raw[i] - hint) < Math.abs(n.raw[at] - hint))) at = i;
    if (hint == null) break;
  }
  if (at < 0) return snippet;

  let s = at;
  let e = at + core.length;

  // A window that opens on an upper-case run ("SUMMARY …", "TORY Lead…")
  // opens at a heading: what came before it belongs to another section.
  const opensAtHeading = /^[A-Z]{2,}\b/.test(core);
  if (!opensAtHeading && !startsAt(n, s)) {
    for (let p = s - 1; p >= Math.max(0, s - MAX_EXTEND); p--) {
      if (!startsAt(n, p)) continue;
      const added = n.text.slice(p, s);
      if (!HEADING.test(added) && !CONTACTISH.test(added)) s = p;
      break;
    }
  }
  if (!endsAt(n, e)) {
    for (let q = e + 1; q <= Math.min(n.text.length, e + MAX_EXTEND); q++) {
      if (!endsAt(n, q)) continue;
      const added = n.text.slice(e, q);
      if (!HEADING.test(added) && !CONTACTISH.test(added)) e = q;
      break;
    }
  }
  if (s === at && e === at + core.length) return snippet;

  // Keep the stored markers for the ends that are still cut.
  const head = s === at && ELLIPSIS_START.test(snippet) ? "…" : "";
  const tail = e === at + core.length && ELLIPSIS_END.test(snippet) ? "…" : "";
  return `${head}${n.text.slice(s, e)}${tail}`;
}
