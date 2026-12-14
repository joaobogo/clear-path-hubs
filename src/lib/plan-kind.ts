/**
 * Which kind of commercial arrangement a workspace is on, in the client's
 * words: a pilot (one role), a monthly plan or a role bundle. Read only from
 * the subscription and allowance records; null when neither says, so the
 * Account page never names a plan type the records do not hold.
 */
import { findPlan } from "@/lib/payments-catalog";

export type PlanKindInput = {
  subscription: { priceId?: string | null } | null;
  allowance: { source?: string | null; label?: string | null } | null;
};

export function planKindLabel({ subscription, allowance }: PlanKindInput): string | null {
  if (subscription) return "Monthly plan";
  if (allowance?.source === "package") {
    const pilotLabel = findPlan("oneoff_pkg_pilot")?.label ?? null;
    const label = (allowance.label ?? "").trim();
    if ((pilotLabel && label === pilotLabel) || /^pilot\b/i.test(label)) return "Pilot (1 role)";
    return "Role bundle";
  }
  return null;
}
