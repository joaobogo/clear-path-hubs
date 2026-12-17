import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  emailOptOutPreferences,
  normalizePreferences,
  NOTIFICATION_EVENTS,
} from "../client-notification-prefs";

/**
 * First-time setup's "Email me for candidates and messages" box used to write
 * only the old boolean columns, which email delivery never reads, so
 * unticking it changed nothing. It must now reach the pref_* columns.
 */
describe("unticking email in first-time setup reaches the columns emails read", () => {
  it("switches off every event that can be switched off", () => {
    const out = emailOptOutPreferences();
    for (const spec of NOTIFICATION_EVENTS) {
      if (spec.modes.includes("off")) expect(out[spec.key]).toBe("off");
      else expect(out[spec.key]).toBeUndefined();
    }
    expect(out.pref_shortlist_delivered).toBe("off");
    expect(out.pref_offer_response).toBe("off");
  });

  it("never writes a mode an event refuses (service notices stay on)", () => {
    const prefs = normalizePreferences(emailOptOutPreferences() as Record<string, unknown>);
    expect(prefs.pref_decision_overdue).toBe("immediate");
    expect(prefs.pref_information_needed).toBe("immediate");
    expect(prefs.pref_shortlist_delivered).toBe("off");
  });

  it("the setup save sends the opt-out only when email is unticked", () => {
    const src = readFileSync("src/lib/client-settings.functions.ts", "utf8");
    expect(src).toMatch(/data\.email_enabled === false \? emailOptOutPreferences\(\) : \{\}/);
    const modal = readFileSync("src/components/client/onboarding-modal.tsx", "utf8");
    expect(modal).toMatch(/email_enabled: emailOptIn/);
  });
});
