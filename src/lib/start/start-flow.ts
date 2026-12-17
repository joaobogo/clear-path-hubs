/**
 * The first-time flow (/start): account → New role → Deploy → /client.
 * (First-Time Flow report, 17 Dec: A3, A4, A8.)
 *
 * Pure helpers shared by the page, the server function and the tests.
 */

/** Free-mail providers: never a company, never a company website. */
export const GENERIC_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "icloud.com",
  "protonmail.com",
  "proton.me",
  "aol.com",
  "live.com",
  "me.com",
  "msn.com",
  "gmx.com",
]);

export function emailDomainOf(email: string): string | null {
  const at = email.trim().lastIndexOf("@");
  if (at === -1) return null;
  const d = email.trim().slice(at + 1).toLowerCase();
  return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d) ? d : null;
}

/** A company email domain, or null for free mail / anything unreadable. */
export function corporateDomainOf(email: string): string | null {
  const d = emailDomainOf(email);
  return d && !GENERIC_EMAIL_DOMAINS.has(d) ? d : null;
}

/**
 * "jane@northwind-health.co.uk" → "Northwind Health". A suggestion only: the
 * page shows it in an editable field. Free mail gives "".
 */
export function companyFromEmail(email: string): string {
  const d = corporateDomainOf(email);
  if (!d) return "";
  const parts = d.split(".");
  // Drop the public suffix: one label, or two for e.g. co.uk / com.br.
  const two = parts.length >= 3 && parts[parts.length - 2].length <= 3;
  const core = parts.slice(0, parts.length - (two ? 2 : 1));
  const name = (core[core.length - 1] ?? "").replace(/[-_]+/g, " ").trim();
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/** Company website guessed from a corporate email; null for free mail. */
export function websiteFromEmail(email: string): string | null {
  const d = corporateDomainOf(email);
  return d ? `https://${d}` : null;
}

/** The role title carried from the homepage ("I'm hiring a ___"). */
export function carriedRoleTitle(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, 200);
}

/** Where the role step lives, with the carried title. */
export function newRolePath(title: string): { to: "/client/positions/new"; search: { title?: string } } {
  const t = carriedRoleTitle(title);
  return { to: "/client/positions/new", search: t ? { title: t } : {} };
}

/**
 * Should a visit to the old /intake go to /start? Only a plain visit: links
 * that resume an account step, a saved draft or a Google return keep the old
 * page so nothing in flight is lost.
 */
export function intakeGoesToStart(search: Record<string, unknown>): boolean {
  const keep = ["resume", "draft", "token", "intakeId", "prefill", "carry", "duplicate"];
  return !keep.some((k) => search[k] !== undefined && search[k] !== null && search[k] !== "");
}

export const START_TERMS_LINE = "I accept the Terms and Privacy policy (one $699 pilot per company).";
export const START_REVIEW_LINE = "We review every new role within 1 business day, then the agents start.";
