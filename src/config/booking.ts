import { DIRECT_CONTACT_EMAIL } from "@/config/direct-contact";
/**
 * Booking configuration — client-safe.
 *
 * "Book a call" opens the owner's Google Calendar appointment-booking page in
 * a new tab, and /contact embeds the same page in an iframe. Bookings land
 * straight in the owner's Google Calendar (with a Google Meet link); there is
 * no booking backend here.
 *
 * Until a valid booking link is set, BOOKING_ENABLED is false and every
 * booking element renders nothing, so the site looks exactly as it did before.
 * The link is DEFAULT_BOOKING_URL below, or VITE_BOOKING_URL when that env
 * var holds a valid https://calendar.google.com/calendar/appointments/... URL.
 *
 * Also here:
 *   - SALES_EMAIL, the one sales address shown as a fallback.
 *   - LEGACY_BOOKING_PATHS, old booking URLs that 301 to /contact (where the
 *     booking embed lives when booking is enabled).
 */

/**
 * The owner's "TaaSFlow intro call" Google Calendar appointment-schedule link
 * goes here (https://calendar.google.com/calendar/appointments/schedules/...).
 * Empty means booking is off.
 */
export const DEFAULT_BOOKING_URL =
  "https://calendar.google.com/calendar/appointments/schedules/AcZssZ0eYYjFjoC3Kw8lL1IVsjG7bOkjTtdPs0jffb9OjmpiO-v9ft4QBIimuzeUI-XCPzv7rDDCuNIA";

const GOOGLE_APPOINTMENTS_URL = /^https:\/\/calendar\.google\.com\/calendar\/appointments\//i;

/** True only for an https Google Calendar appointment-booking URL. */
export function isGoogleBookingUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!GOOGLE_APPOINTMENTS_URL.test(trimmed)) return false;
  try {
    return new URL(trimmed).hostname.toLowerCase() === "calendar.google.com";
  } catch {
    return false;
  }
}

/** The booking page, or null when no valid link is configured. */
export function resolveBookingUrl(envValue?: string, fallback: string = DEFAULT_BOOKING_URL): string | null {
  if (isGoogleBookingUrl(envValue)) return envValue.trim();
  if (isGoogleBookingUrl(fallback)) return fallback.trim();
  return null;
}

/** The embeddable form of a booking URL (`gv=true`), or null. */
export function bookingEmbedUrl(bookingUrl: string | null): string | null {
  if (!bookingUrl) return null;
  const url = new URL(bookingUrl);
  url.searchParams.set("gv", "true");
  return url.toString();
}

const env = (import.meta.env ?? {}) as Record<string, string | undefined>;

/** Where "Book a call" opens (new tab). Null while booking is off. */
export const BOOKING_URL: string | null = resolveBookingUrl(env.VITE_BOOKING_URL);

/** The same page for the /contact iframe. Null while booking is off. */
export const BOOKING_EMBED_URL: string | null = bookingEmbedUrl(BOOKING_URL);

/** Every booking element renders nothing while this is false. */
export const BOOKING_ENABLED: boolean = BOOKING_URL !== null;

/** Old booking URLs. Each one 301-redirects to /contact (see seo/edge-policy.ts). */
export const LEGACY_BOOKING_PATHS: readonly string[] = [
  "/book",
  "/book-call",
  "/book-a-call",
  "/schedule",
  "/demo",
];

/** Where the legacy booking URLs now land. */
export const BOOKING_REDIRECT_TARGET = "/contact" as const;

/**
 * The one sales address used as the fallback whenever a form cannot complete.
 * Same address the contact page lists: the direct, monitored inbox.
 */
export const SALES_EMAIL = DIRECT_CONTACT_EMAIL;
