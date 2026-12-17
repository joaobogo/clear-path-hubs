/**
 * The site-wide call-to-action vocabulary.
 *
 * Two buttons and one text link (primary self-serve start, secondary message). Every public page uses these labels and
 * destinations; do not invent new labels for the same two actions.
 * Payments are disabled (`PAYMENTS_ENABLED=false`), so the primary action is
 * starting, never "Buy", "Pay" or "Start free trial". The price and review rule
 * are stated once, at the bottom of this file, and imported wherever shown.
 */
import { PRICE_PILOT_USD } from "@/config/pricing-core";

/**
 * The self-serve start: create the account, add the role, deploy the agents.
 * Every "start" button on the public site goes here (first-time flow, 17 Dec).
 */
export const START_PATH = "/start" as const;

/** Primary employer action: the self-serve start (account → role → deploy). */
export const CTA_PRIMARY = {
  label: `Start a $${PRICE_PILOT_USD} pilot`,
  to: START_PATH,
} as const;

/** The pilot form's own submit button: the request itself (payments are off). */
export const CTA_PILOT_REQUEST = {
  label: `Request my $${PRICE_PILOT_USD} pilot`,
} as const;

/** The role input's button, wherever the "I'm hiring a" input appears. Carries the role as ?role=. */
export const CTA_RUN_ROLE = {
  label: "Run this role",
  to: START_PATH,
} as const;

/** /start with the typed role carried, e.g. /start?role=Registered%20nurse. */
export function startHref(role?: string | null): string {
  const r = (role ?? "").trim();
  return r ? `${START_PATH}?role=${encodeURIComponent(r)}` : START_PATH;
}

/** Quiet link for visitors who want to see the process first. */
export const CTA_HOW_IT_WORKS = {
  label: "See how it works",
  to: "/how-it-works",
} as const;

/** Ready buyers who already have a job description: the same self-serve start. */
export const CTA_FULL_INTAKE = {
  label: "Create your account and add the role",
  to: START_PATH,
} as const;

/** Secondary action. Opens the contact form. "Book a call" (Google Calendar) is separate: see config/booking.ts. */
export const CTA_MESSAGE = {
  label: "Send us a message",
  to: "/contact",
} as const;

/** Enterprise and more-than-100-position inquiries. */
export const CTA_ENTERPRISE = {
  label: "Talk to us about volume hiring",
  to: "/contact",
} as const;

export const CTA_PRICING = {
  label: "See pricing",
  to: "/pricing",
} as const;

/** The one price sentence on the self-serve path (decision 2, 17 Dec). */
export const PRICE_SENTENCE = `$${PRICE_PILOT_USD} for your first role. You pay only once we've confirmed the brief with you.`;

/** The one review sentence on the self-serve path (decision 1, 17 Dec). */
/**
 * The sign-up path names no figure: the price is set per client and lives on
 * the pricing page only (John, 17 Dec). Honest about when money comes in.
 */
export const PAY_SENTENCE = "Nothing to pay today. We confirm the brief and the price with you before the search starts.";

export const REVIEW_SENTENCE = "We review every new role within 1 business day, then the agents start.";

/** The homepage hero sub-line. */
export const HERO_SUBLINE = "Create your account, add the role, deploy the agents. Under a minute.";
