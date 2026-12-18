/**
 * "Changes kept on this device · 18 Dec 2026, 15:01 GMT-3" (QA round 3: the
 * label flipped between "18:01 UTC" and "15:01 GMT-3" as the workspace zone
 * loaded). A copy kept in this browser is told in this browser's own time
 * zone, always, in the app's one date-time format. Only called in the
 * browser (the time is set by an effect), so server and client never differ.
 */
import { formatDateTime } from "@/lib/format/datetime";

/** The browser's own zone, or UTC when it cannot be read. */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function formatOnThisDevice(value: number | string | Date | null | undefined, zone = deviceTimeZone()): string {
  return formatDateTime(value, "", zone);
}
