/**
 * Review 3 (18 Dec 2026): the Account page's top bar read "Workspace" while
 * the menu entry that opens it reads "Account". The top bar now names the
 * section first ("Account / Workspace"); the last crumb is still the tab.
 */
import { describe, expect, it } from "vitest";
import {
  buildBreadcrumbs,
  sectionTabsAsCrumbSources,
  withSectionGroupCrumb,
} from "@/components/workspace/workspace-shell";
import { clientNavItems } from "@/config/client-nav";

function crumbsFor(role: "client" | "admin", path: string, search: Record<string, unknown> = {}) {
  const sources = [...sectionTabsAsCrumbSources(role, path, search), ...clientNavItems(true)];
  return withSectionGroupCrumb(role, path, search, buildBreadcrumbs(path, sources)).map((c) => c.label);
}

describe("client top bar names the Account section like the menu", () => {
  it("Account tabs read under Account", () => {
    expect(crumbsFor("client", "/client/account")).toEqual(["Account", "Workspace"]);
    expect(crumbsFor("client", "/client/account", { tab: "team" })).toEqual(["Account", "Team & roles"]);
    expect(crumbsFor("client", "/client/account", { tab: "plan" })).toEqual(["Account", "Plan & billing"]);
  });

  it("screens whose tab is the menu entry, or has its own URL, are unchanged", () => {
    expect(crumbsFor("client", "/client/positions")).toEqual(["Roles"]);
    expect(crumbsFor("client", "/client/conversations")).toEqual(["Messages"]);
    expect(crumbsFor("client", "/client/talent-pool")).toEqual(["Talent pool"]);
  });

  it("Setup sits in the Account tab row, so it reads under Account (wave 2)", () => {
    expect(crumbsFor("client", "/client/onboarding")).toEqual(["Account", "Setup"]);
  });

  it("the menu label is Account", () => {
    expect(clientNavItems(true).map((n) => n.label)).toEqual([
      "Overview",
      "Roles",
      "Candidates",
      "Messages",
      "Account",
    ]);
    expect(clientNavItems(false).map((n) => n.label)).not.toContain("Account");
  });
});
