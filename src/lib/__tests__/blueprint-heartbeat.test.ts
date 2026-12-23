import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));

import { blueprintHeartbeatAt } from "@/lib/blueprint-pipeline.server";

function adminWith(rows: unknown[] | null, fail = false) {
  const chain: Record<string, unknown> = {};
  for (const k of ["select", "eq", "order"]) chain[k] = () => chain;
  chain.limit = async () => {
    if (fail) throw new Error("boom");
    return { data: rows };
  };
  return { from: () => chain };
}

describe("blueprintHeartbeatAt", () => {
  it("uses the newest blueprint stage change, not later unrelated edits", async () => {
    const admin = adminWith([
      { created_at: "2026-12-22T15:53:46Z", after: "researching_company", before: "researching_company" },
      { created_at: "2026-12-22T15:41:23Z", after: "researching_company", before: "researching_company" },
      { created_at: "2026-12-22T15:38:51Z", after: "researching_company", before: "analyzing_jd" },
      { created_at: "2026-12-22T15:38:50Z", after: "analyzing_jd", before: "queued" },
    ]);
    expect(await blueprintHeartbeatAt(admin, "p", "2026-12-22T15:54:53Z")).toBe("2026-12-22T15:38:51Z");
  });

  it("falls back to updated_at when the audit read has nothing or fails", async () => {
    expect(await blueprintHeartbeatAt(adminWith([]), "p", "x")).toBe("x");
    expect(await blueprintHeartbeatAt(adminWith(null, true), "p", "y")).toBe("y");
  });
});
