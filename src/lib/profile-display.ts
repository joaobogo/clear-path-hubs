// How a candidate's availability and work authorisation read on the client
// card. Profiles store these as JSON in several shapes, written by the parser,
// imports and recruiters over time:
//
//   availability:       "text" | {status} | {status, source} | {note} |
//                       {note, notice, status: "available"}
//   work_authorization: "text" | {notes, eu_right_to_work, visa_required} |
//                       {value, source} | {note} |
//                       {status, source, to_confirm, visa_required}
//
// Only the candidate-facing statement is shown. `source` (where we learned it)
// and `to_confirm` (the recruiter's open question) are internal and never
// reach the client.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

const DEMO_SEED = /TAASFLOW_DEMO_SEED/i;

function str(v: unknown): string | null {
  if (v == null || typeof v === "object") return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

/** A machine code such as "available" or "needs_sponsorship", not a sentence. */
function isCode(s: string): boolean {
  return /^[a-z][a-z0-9_-]*$/.test(s);
}

/** "needs_sponsorship" → "Needs sponsorship". */
function humanise(code: string): string {
  const words = code.replace(/[_-]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function availabilityText(raw: unknown): string | null {
  if (!raw) return null;
  if (typeof raw !== "object") return str(raw);
  const r = raw as AnyRow;
  const status = str(r.status) ?? str(r.value);
  const detail = str(r.notice) ?? str(r.note);
  // A bare status code ("available") says less than the notice period beside it.
  if (status && !isCode(status)) return status;
  if (detail) return detail;
  return status ? humanise(status) : null;
}

export function workAuthorizationText(raw: unknown): string | null {
  if (!raw) return null;
  if (typeof raw !== "object") {
    const s = str(raw);
    return s && DEMO_SEED.test(s) ? null : s;
  }
  const r = raw as AnyRow;
  const notes = str(r.notes) ?? str(r.note);
  const usableNotes = notes && !DEMO_SEED.test(notes) ? notes : null;
  const status = str(r.status);
  const statement =
    usableNotes ??
    str(r.required) ??
    str(r.summary) ??
    str(r.value) ??
    (status ? (isCode(status) ? humanise(status) : status) : null);
  return statement;
}
