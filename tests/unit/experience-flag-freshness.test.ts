import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CLIENT_EXPERIENCE_QUERY_OPTIONS } from "@/hooks/use-client-experience-v2";

// Bug (17 Dec 2026): the switch was read once and kept forever, so an "off"
// read in the seconds after the column was added stayed "off" in the open tab.
describe("client experience switch stays fresh", () => {
  it("re-checks after a minute and on focus, and retries once", () => {
    expect(CLIENT_EXPERIENCE_QUERY_OPTIONS.staleTime).toBe(60_000);
    expect(CLIENT_EXPERIENCE_QUERY_OPTIONS.refetchOnWindowFocus).toBe(true);
    expect(CLIENT_EXPERIENCE_QUERY_OPTIONS.retry).toBe(1);
  });
  it("every reader uses the shared rule, none keeps it forever", () => {
    for (const f of [
      "src/hooks/use-client-experience-v2.ts",
      "src/routes/_authenticated/client.positions.$id_.launch.tsx",
      "src/routes/_authenticated/client.candidates.reveal.tsx",
    ]) {
      const s = readFileSync(f, "utf8");
      expect(s, f).toContain("...CLIENT_EXPERIENCE_QUERY_OPTIONS");
      expect(s, f).not.toMatch(/clientExperienceQueryKey\(orgId\),[\s\S]{0,200}staleTime: Infinity/);
    }
  });
  it("the server reply is never cached", () => {
    const s = readFileSync("src/lib/client/experience-flag.functions.ts", "utf8");
    expect(s).toContain('setResponseHeader("Cache-Control", "no-store")');
  });
});
