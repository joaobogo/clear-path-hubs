/**
 * Client experience v2 switch (build spec v2, Appendix E: experience-flag.test.ts).
 *
 * The read must never be what breaks a workspace: no column, any error, or a
 * request for someone else's workspace all read as "off". Only the org whose
 * row says true is on. The staff toggle is staff-only and audited, and no
 * signed-in user can write the column directly.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  __resetExperienceFlagWarnings,
  isMissingColumnError,
  readClientExperienceFlag,
  type ResolveWorkspace,
} from "@/lib/client/experience-flag";

const ORG_A = "11111111-1111-4111-8111-111111111111";
const ORG_B = "22222222-2222-4222-8222-222222222222";

function client(result: { data: unknown; error: unknown }) {
  const calls: Array<{ table: string; id?: string; columns?: string }> = [];
  const api = {
    from(table: string) {
      const call: { table: string; id?: string; columns?: string } = { table };
      calls.push(call);
      const q = {
        select(columns: string) {
          call.columns = columns;
          return q;
        },
        eq(_k: string, v: string) {
          call.id = v;
          return q;
        },
        maybeSingle: async () => result,
      };
      return q;
    },
  };
  return { api, calls };
}

const memberOf =
  (orgId: string | null): ResolveWorkspace =>
  async () => ({ active: orgId ? { organization_id: orgId } : null });

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  __resetExperienceFlagWarnings();
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

describe("readClientExperienceFlag", () => {
  it("is true only for the org whose row says true", async () => {
    const { api, calls } = client({ data: { client_experience_v2: true }, error: null });
    await expect(
      readClientExperienceFlag({ supabase: api, userId: "u", orgId: ORG_A, resolve: memberOf(ORG_A) }),
    ).resolves.toEqual({ v2: true });
    expect(calls).toEqual([{ table: "organizations", columns: "client_experience_v2", id: ORG_A }]);
  });

  it("is false when the row says false", async () => {
    const { api } = client({ data: { client_experience_v2: false }, error: null });
    await expect(
      readClientExperienceFlag({ supabase: api, userId: "u", orgId: ORG_A, resolve: memberOf(ORG_A) }),
    ).resolves.toEqual({ v2: false });
  });

  it("is false for another org, without reading its row", async () => {
    // The resolver falls back to the caller's own workspace; that must not be
    // mistaken for access to the one asked about.
    const { api, calls } = client({ data: { client_experience_v2: true }, error: null });
    await expect(
      readClientExperienceFlag({ supabase: api, userId: "u", orgId: ORG_B, resolve: memberOf(ORG_A) }),
    ).resolves.toEqual({ v2: false });
    await expect(
      readClientExperienceFlag({ supabase: api, userId: "u", orgId: ORG_B, resolve: memberOf(null) }),
    ).resolves.toEqual({ v2: false });
    expect(calls).toEqual([]);
  });

  it("is false when the column is missing, and logs that once", async () => {
    const { api } = client({
      data: null,
      error: { code: "42703", message: "column organizations.client_experience_v2 does not exist" },
    });
    for (let i = 0; i < 3; i++) {
      await expect(
        readClientExperienceFlag({ supabase: api, userId: "u", orgId: ORG_A, resolve: memberOf(ORG_A) }),
      ).resolves.toEqual({ v2: false });
    }
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toMatch(/0021/);
  });

  it("is false on any other error and when the resolver throws", async () => {
    const { api } = client({ data: null, error: { code: "57014", message: "statement timeout" } });
    await expect(
      readClientExperienceFlag({ supabase: api, userId: "u", orgId: ORG_A, resolve: memberOf(ORG_A) }),
    ).resolves.toEqual({ v2: false });
    await expect(
      readClientExperienceFlag({
        supabase: api,
        userId: "u",
        orgId: ORG_A,
        resolve: async () => {
          throw new Error("network");
        },
      }),
    ).resolves.toEqual({ v2: false });
  });

  it("treats only a literal true as on", async () => {
    for (const v of ["true", 1, null, undefined]) {
      const { api } = client({ data: { client_experience_v2: v }, error: null });
      await expect(
        readClientExperienceFlag({ supabase: api, userId: "u", orgId: ORG_A, resolve: memberOf(ORG_A) }),
      ).resolves.toEqual({ v2: false });
    }
  });

  it("recognises PostgREST's missing-column errors", () => {
    expect(isMissingColumnError({ code: "42703" })).toBe(true);
    expect(isMissingColumnError({ code: "PGRST204" })).toBe(true);
    expect(isMissingColumnError({ message: "Could not find the 'client_experience_v2' column" })).toBe(true);
    expect(isMissingColumnError({ code: "57014", message: "timeout" })).toBe(false);
    expect(isMissingColumnError(null)).toBe(false);
  });
});

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("the switch's write path", () => {
  const fns = read("src/lib/client/experience-flag.functions.ts");
  const setter = fns.slice(fns.indexOf("export const setClientExperienceFlag"));

  it("checks platform staff before anything else", () => {
    const staffAt = setter.indexOf('rpc("is_platform_staff"');
    expect(staffAt).toBeGreaterThan(-1);
    expect(setter.indexOf('throw new Error("forbidden")')).toBeGreaterThan(staffAt);
    expect(staffAt).toBeLessThan(setter.indexOf(".update("));
  });

  it("writes an audit event with the before and after value", () => {
    expect(setter).toMatch(/writeAudit\(\{[\s\S]*action: "organization\.client_experience_v2"/);
    expect(setter).toMatch(/before: \{ client_experience_v2:/);
    expect(setter).toMatch(/after: \{ client_experience_v2:/);
  });

  it("the read uses the same workspace resolver as getClientContext", () => {
    expect(fns).toMatch(/resolve: resolveContext/);
    // Called inside a Promise.all since the round 3 speed pass, so no "await"
    // directly in front of it.
    expect(read("src/lib/client-context.functions.ts")).toMatch(/\bresolveContext\(/);
  });

  it("has no URL parameter that turns it on", () => {
    const layout = read("src/routes/_authenticated/client.tsx");
    const schema = layout.slice(layout.indexOf("const searchSchema"), layout.indexOf("export const Route"));
    expect(schema).not.toMatch(/experience|v2|mc/i);
  });
});

describe("the migration", () => {
  const dir = join(process.cwd(), "drizzle/migrations");
  const file = readdirSync(dir).find((f) => f.includes("client_experience_v2"));

  it("adds the column, off by default, and nothing else that widens access", () => {
    expect(file).toBeDefined();
    const sql = readFileSync(join(dir, file!), "utf8").replace(/--.*$/gm, "");
    expect(sql).toMatch(/ADD COLUMN IF NOT EXISTS client_experience_v2 boolean NOT NULL DEFAULT false/);
    expect(sql).not.toMatch(/\bGRANT\b/i);
    expect(sql).not.toMatch(/\bPOLICY\b/i);
  });

  it("is recorded in the drizzle journal", () => {
    const journal = JSON.parse(read("drizzle/migrations/meta/_journal.json")) as {
      entries: Array<{ tag: string }>;
    };
    expect(journal.entries.map((e) => e.tag)).toContain(file!.replace(/\.sql$/, ""));
  });

  it("no signed-in user can write the column (it is not in the organizations column grant)", () => {
    const supa = join(process.cwd(), "supabase/migrations");
    const fix = readdirSync(supa).find((f) => f.includes("self_write_column_privileges"))!;
    const sql = readFileSync(join(supa, fix), "utf8");
    const m = sql.match(/GRANT UPDATE \(([^)]*)\)\s*ON public\.organizations TO authenticated/s);
    expect(m).not.toBeNull();
    expect(m![1]).not.toMatch(/client_experience_v2/);
  });
});
