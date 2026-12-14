import { describe, expect, it } from "vitest";
import { navItemMatches } from "@/components/workspace/workspace-shell";

describe("navItemMatches", () => {
  const candidates = { to: "/client/candidates", alsoMatches: ["/client/talent-pool"] };

  it("matches its own path and children", () => {
    expect(navItemMatches(candidates, "/client/candidates")).toBe(true);
    expect(navItemMatches(candidates, "/client/candidates/abc")).toBe(true);
  });

  it("keeps the section highlighted on a tab that lives at its own URL", () => {
    expect(navItemMatches(candidates, "/client/talent-pool")).toBe(true);
  });

  it("does not match a sibling that only shares a prefix", () => {
    expect(navItemMatches(candidates, "/client/candidates-old")).toBe(false);
    expect(navItemMatches(candidates, "/client/talent-pool-x")).toBe(false);
  });

  it("respects exact entries", () => {
    expect(navItemMatches({ to: "/client", exact: true }, "/client")).toBe(true);
    expect(navItemMatches({ to: "/client", exact: true }, "/client/positions")).toBe(false);
  });
});
