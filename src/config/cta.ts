/**
 * The site-wide call-to-action vocabulary.
 *
 * Two buttons and one text link (primary pilot request, secondary message). Every public page uses these labels and
 * destinations; do not invent new labels for the same two actions.
 * Payments are disabled (`PAYMENTS_ENABLED=false`), so the primary action is a
 * request, never "Buy", "Pay" or "Start free trial".
 */
import { PRICE_PILOT_USD } from "@/config/pricing-core";

/** Primary employer action. Goes to the pilot page, which opens with the short inquiry form. */
export const CTA_PRIMARY = {
  label: `Start a $${PRICE_PILOT_USD} pilot`,
  to: "/pilot",
} as const;

/** The pilot form's own submit button: the request itself (payments are off). */
export const CTA_PILOT_REQUEST = {
  label: `Request my $${PRICE_PILOT_USD} pilot`,
} as const;

/** The role input's button, wherever the "I'm hiring a" input appears. */
export const CTA_RUN_ROLE = {
  label: "Run this role",
  to: "/intake",
} as const;

/** Quiet link for visitors who want to see the process first. */
export const CTA_HOW_IT_WORKS = {
  label: "See how it works",
  to: "/how-it-works",
} as const;

/** Ready buyers who already have a job description go straight to the full intake. */
export const CTA_FULL_INTAKE = {
  label: "Start the full role intake",
  to: "/intake",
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
