/**
 * "Your company already has a workspace" on /start (QA review 18 Dec, item 8).
 *
 * Someone signing up with an address on a domain that already has a TaaSFlow
 * workspace used to hit plain red text, after typing a password, with nothing
 * to do. The page now checks the domain as soon as the email is entered and
 * offers "Request access": the workspace admins get an in-app notification
 * and can invite the person from Team.
 *
 * Pure helpers shared by the page, the server functions and the tests.
 * BROWSER-SAFE.
 */
import { corporateDomainOf } from "./start-flow";

/** Debounce before the page checks a typed email (it also checks on blur). */
export const DOMAIN_CHECK_DEBOUNCE_MS = 600;

/**
 * The domain worth checking for a typed email, or null. Free mail and
 * half-typed addresses are never sent: they can't match a company.
 */
export function domainToCheck(email: string): string | null {
  const mail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(mail)) return null;
  return corporateDomainOf(mail);
}

/** The card's copy. Never names the company: the visitor already knows it. */
export const WORKSPACE_EXISTS_COPY = {
  title: "Your company is already on TaaSFlow",
  body: "Ask to join and a workspace admin can add you in a click. You'll get an email to set up your account once they do.",
  request: "Request access",
  differentEmail: "Use a different email",
  sent: "Request sent",
  sentBody:
    "We've let your workspace admins know. You'll get an email to set up your account once one of them adds you.",
  failed: "We couldn't send your request. Please try again.",
} as const;

/** Idempotency scope: one open request per person per workspace. */
export function joinRequestScope(organizationId: string, email: string): string {
  return `join_request:${organizationId}:${email.trim().toLowerCase()}`;
}

/** A display name for the requester: "Jane Doe", else the email itself. */
export function requesterLabel(input: {
  firstName?: string;
  lastName?: string;
  email: string;
}): string {
  const name = `${input.firstName ?? ""} ${input.lastName ?? ""}`.replace(/\s+/g, " ").trim();
  const email = input.email.trim().toLowerCase();
  return name ? `${name} (${email})` : email;
}

/** What the workspace admins read in their bell. */
export function joinRequestNotification(input: {
  firstName?: string;
  lastName?: string;
  email: string;
}): { title: string; body: string } {
  const who = requesterLabel(input);
  return {
    title: `${who} asked to join your workspace`,
    body: "They tried to sign up with your company email. If they should have access, invite them from Team.",
  };
}
