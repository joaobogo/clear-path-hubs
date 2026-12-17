import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { absoluteLink, emailLinkPath } from "../notification-email.server";
import { resolveClientNotificationLink } from "../notifications/client-link";

/**
 * Some client events were written with a staff path (intake_submitted and
 * position_updated use /admin/positions/<id>). The bell already maps those;
 * the email button must open the same client page, never an /admin URL.
 */
describe("notification email button for client readers", () => {
  const adminRow = {
    event_type: "intake_submitted",
    audience: "client",
    link_path: "/admin/positions/p-1",
    entity_type: "position",
    entity_id: "p-1",
  };

  it("maps an /admin path to the client page for the same record", () => {
    expect(emailLinkPath(adminRow)).toBe("/client/positions/p-1");
    expect(absoluteLink(emailLinkPath(adminRow))).toMatch(/\/client\/positions\/p-1$/);
  });

  it("opens the same page as the bell", () => {
    expect(emailLinkPath(adminRow)).toBe(resolveClientNotificationLink(adminRow));
  });

  it("never gives a client an /admin link, whatever the entity", () => {
    for (const entity_type of ["position", "candidate_match", "application", "organization", null]) {
      const out = emailLinkPath({ ...adminRow, entity_type, entity_id: "x" });
      expect(out ?? "").not.toMatch(/^\/admin/);
    }
  });

  it("leaves client paths and staff mail alone", () => {
    expect(emailLinkPath({ ...adminRow, link_path: "/client/candidates/c-1" })).toBe("/client/candidates/c-1");
    expect(emailLinkPath({ ...adminRow, audience: "admin" })).toBe("/admin/positions/p-1");
  });

  it("both dispatch paths carry the entity reference the mapping needs", () => {
    const emit = readFileSync("src/lib/notifications.functions.ts", "utf8");
    expect(emit).toMatch(/link_path, audience, entity_type, entity_id/);
    expect(emit).toMatch(/entity_type: \(n\.entity_type/);
    const mail = readFileSync("src/lib/notification-email.server.ts", "utf8");
    expect(mail).toMatch(/link_path, audience, entity_type, entity_id/); // retry path
    expect(mail).toMatch(/actionUrl: absoluteLink\(emailLinkPath\(n\)\)/);
  });
});
