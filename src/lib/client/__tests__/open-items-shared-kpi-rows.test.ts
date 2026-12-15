import { describe, it, expect, vi, beforeEach } from "vitest";

const assertWorkspaceAccess = vi.fn(async () => undefined);
const loadKpiRows = vi.fn(async () => []);

vi.mock("@/lib/authz/workspace-access", () => ({ assertWorkspaceAccess }));
vi.mock("@/lib/client-kpi.server", async (orig) => ({
  ...(await orig<typeof import("@/lib/client-kpi.server")>()),
  loadKpiRows,
}));

// A query builder that records each table read and resolves to no rows.
function fakeSupabase() {
  const tables: string[] = [];
  const builder = (): unknown =>
    new Proxy(
      {},
      {
        get(_t, prop) {
          if (prop === "then")
            return (resolve: (v: unknown) => void) => resolve({ data: [], error: null });
          return () => builder();
        },
      },
    );
  return {
    tables,
    from(table: string) {
      tables.push(table);
      return builder();
    },
  };
}

describe("loadClientOpenItems with rows shared by the Overview", () => {
  beforeEach(() => {
    assertWorkspaceAccess.mockClear();
    loadKpiRows.mockClear();
  });

  it("reuses the caller's KPI rows and skips the second access check", async () => {
    const { loadClientOpenItems } = await import("@/lib/client/open-items.server");
    const sb = fakeSupabase();
    const res = await loadClientOpenItems(sb, "user", "org", {
      kpiRows: Promise.resolve([]),
      accessChecked: true,
    });
    expect(loadKpiRows).not.toHaveBeenCalled();
    expect(assertWorkspaceAccess).not.toHaveBeenCalled();
    expect(res.items).toEqual([]);
    expect(sb.tables).toEqual(
      expect.arrayContaining(["position_info_requests", "interviews", "positions"]),
    );
  });

  it("still checks access and loads its own rows when called on its own", async () => {
    const { loadClientOpenItems } = await import("@/lib/client/open-items.server");
    await loadClientOpenItems(fakeSupabase(), "user", "org");
    expect(assertWorkspaceAccess).toHaveBeenCalledWith(expect.anything(), "user", "org");
    expect(loadKpiRows).toHaveBeenCalledTimes(1);
  });
});
