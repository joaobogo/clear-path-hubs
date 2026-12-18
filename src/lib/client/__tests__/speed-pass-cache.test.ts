import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";

// The suite runs in node: minimal in-memory Web Storage for both stores.
function memStorage() {
  const mem = new Map<string, string>();
  return {
    get length() {
      return mem.size;
    },
    key: (i: number) => Array.from(mem.keys())[i] ?? null,
    getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
    setItem: (k: string, v: string) => void mem.set(k, String(v)),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
  };
}
(globalThis as unknown as { window: unknown }).window = {
  localStorage: memStorage(),
  sessionStorage: memStorage(),
};

// The auth listener is not exercised here; keep the Supabase client out of node.
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
}));
vi.mock("@/lib/client-context.functions", () => ({
  getClientContext: vi.fn(async () => ({ active: { organization_id: FRESH_ORG } })),
}));

const ORG = "11111111-1111-4111-8111-111111111111";
const FRESH_ORG = "22222222-2222-4222-8222-222222222222";

const { clearWarm, setWarmUser, warmKeys, writeWarm } = await import("@/lib/client/warm-start");
const {
  installWarmQueries,
  isWarmQueryKey,
  readWarmQueries,
  writeWarmQuery,
  WARM_QUERY_MAX_AGE_MS,
  WARM_QUERY_MAX_BYTES,
} = await import("@/lib/client/warm-queries");
const { cachedAllCandidates, isAllCandidatesKey } = await import(
  "@/lib/client/shared-query-cache"
);
const { loaderClientOrgId } = await import("@/lib/client/route-prefetch");

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  setWarmUser(null);
});

describe("warm queries (sessionStorage list cache)", () => {
  it("keeps only allow-listed, workspace-scoped keys", () => {
    expect(isWarmQueryKey(["client-overview", ORG])).toBe(true);
    expect(isWarmQueryKey(["client-positions", ORG, "all"])).toBe(true);
    expect(isWarmQueryKey(["client-account", ORG])).toBe(true);
    // Candidate lists carry contact details: never written.
    expect(isWarmQueryKey(["client-candidates", ORG, "overview-best"])).toBe(false);
    expect(isWarmQueryKey(["client-candidate", ORG, "x"])).toBe(false);
    expect(isWarmQueryKey(["conversations", ORG])).toBe(false);
    // No workspace id, or not a workspace id.
    expect(isWarmQueryKey(["client-overview"])).toBe(false);
    expect(isWarmQueryKey(["client-overview", undefined])).toBe(false);
    expect(isWarmQueryKey(["client-overview", "not-an-id"])).toBe(false);
  });

  it("writes nothing without a confirmed user, and refuses oversized answers", () => {
    expect(writeWarmQuery(["client-overview", ORG], { a: 1 }, null)).toBe(false);
    expect(readWarmQueries()).toHaveLength(0);
    const big = "x".repeat(WARM_QUERY_MAX_BYTES + 10);
    expect(writeWarmQuery(["client-overview", ORG], { big }, "u1")).toBe(false);
    expect(readWarmQueries()).toHaveLength(0);
  });

  it("drops expired entries", () => {
    const now = Date.now();
    writeWarmQuery(["client-overview", ORG], { a: 1 }, "u1", now - WARM_QUERY_MAX_AGE_MS - 1);
    expect(readWarmQueries(now)).toHaveLength(0);
  });

  it("restores a remembered read as out of date, so it shows and then refreshes", () => {
    const at = Date.now() - 5_000;
    writeWarmQuery(["client-positions", ORG, "all"], [{ id: "r1" }], "u1", at);
    const qc = new QueryClient();
    const stop = installWarmQueries(qc);
    const q = qc.getQueryCache().find({ queryKey: ["client-positions", ORG, "all"] })!;
    expect(q.state.data).toEqual([{ id: "r1" }]);
    expect(q.state.dataUpdatedAt).toBe(at);
    expect(q.state.isInvalidated).toBe(true);
    stop();
  });

  it("remembers successful reads for the confirmed user only", async () => {
    const qc = new QueryClient();
    const stop = installWarmQueries(qc);
    setWarmUser("u1");
    await qc.fetchQuery({ queryKey: ["client-account", ORG], queryFn: async () => ({ seats: 3 }) });
    await qc.fetchQuery({
      queryKey: ["client-candidates", ORG, "overview-best"],
      queryFn: async () => [{ email: "a@b.c" }],
    });
    const entries = readWarmQueries();
    expect(entries.map((e) => e.k)).toEqual([["client-account", ORG]]);
    expect(entries[0].u).toBe("u1");
    stop();
  });

  it("forgets everything, in storage and in the cache, on sign-out (clearWarm)", () => {
    writeWarmQuery(["client-overview", ORG], { a: 1 }, "u1");
    const qc = new QueryClient();
    const stop = installWarmQueries(qc);
    expect(qc.getQueryData(["client-overview", ORG])).toEqual({ a: 1 });
    clearWarm();
    expect(readWarmQueries()).toHaveLength(0);
    expect(qc.getQueryData(["client-overview", ORG])).toBeUndefined();
    stop();
  });

  it("drops another user's restored answers when a different session is found", () => {
    writeWarmQuery(["client-overview", ORG], { a: 1 }, "u1");
    const qc = new QueryClient();
    const stop = installWarmQueries(qc);
    clearWarm("u2");
    expect(qc.getQueryData(["client-overview", ORG])).toBeUndefined();
    expect(readWarmQueries()).toHaveLength(0);
    stop();
  });

  it("keeps the same user's answers when the session confirms them", () => {
    writeWarmQuery(["client-overview", ORG], { a: 1 }, "u1");
    const qc = new QueryClient();
    const stop = installWarmQueries(qc);
    clearWarm("u1");
    expect(qc.getQueryData(["client-overview", ORG])).toEqual({ a: 1 });
    expect(readWarmQueries()).toHaveLength(1);
    stop();
  });

  it("forgets an entry when its query leaves the cache (org switch clears it)", () => {
    writeWarmQuery(["client-overview", ORG], { a: 1 }, "u1");
    const qc = new QueryClient();
    const stop = installWarmQueries(qc);
    qc.clear();
    expect(readWarmQueries()).toHaveLength(0);
    stop();
  });
});

describe("one answer under several keys (shared-query-cache)", () => {
  it("recognises every key whose server call was 'all candidates of the workspace'", () => {
    expect(isAllCandidatesKey(["client-candidates", ORG, "overview-best"], ORG)).toBe(true);
    expect(isAllCandidatesKey(["client-candidates", ORG, "", "all", "all", "all"], ORG)).toBe(true);
    // Stage and filter are applied in the browser: still the same call.
    expect(isAllCandidatesKey(["client-candidates", ORG, "", "shortlisted", "all", "top"], ORG)).toBe(
      true,
    );
    // A role or a fit band is sent to the server: a different answer.
    expect(isAllCandidatesKey(["client-candidates", ORG, "role-1", "all", "all", "all"], ORG)).toBe(
      false,
    );
    expect(isAllCandidatesKey(["client-candidates", ORG, "", "all", "strong", "all"], ORG)).toBe(
      false,
    );
    expect(isAllCandidatesKey(["client-candidates", ORG, "", "any-fit"], ORG)).toBe(false);
    expect(isAllCandidatesKey(["client-candidates", FRESH_ORG, "overview-best"], ORG)).toBe(false);
  });

  it("returns the newest cached answer with its real read time", () => {
    const qc = new QueryClient();
    qc.setQueryData(["client-candidates", ORG, "overview-best"], ["old"], { updatedAt: 1_000 });
    qc.setQueryData(["client-candidates", ORG, "", "all", "all", "all"], ["new"], {
      updatedAt: 2_000,
    });
    qc.setQueryData(["client-candidates", ORG, "role-1", "all", "all", "all"], ["role"], {
      updatedAt: 3_000,
    });
    expect(cachedAllCandidates(qc, ORG)).toEqual({ data: ["new"], updatedAt: 2_000 });
    expect(cachedAllCandidates(qc, FRESH_ORG)).toBeUndefined();
    expect(cachedAllCandidates(qc, null)).toBeUndefined();
  });
});

describe("loader workspace id (route-prefetch)", () => {
  it("uses the cached context first", async () => {
    const qc = new QueryClient();
    qc.setQueryData(["client-context", null], { active: { organization_id: ORG } });
    expect(await loaderClientOrgId(qc, null)).toBe(ORG);
  });

  it("uses last visit's remembered context without waiting for a read, marked out of date", async () => {
    writeWarm(warmKeys.context(null), "u1", { active: { organization_id: ORG } });
    const qc = new QueryClient();
    expect(await loaderClientOrgId(qc, null)).toBe(ORG);
    const q = qc.getQueryCache().find({ queryKey: ["client-context", null] })!;
    expect(q.state.dataUpdatedAt).toBe(0);
  });

  it("reads the context when nothing is cached or remembered", async () => {
    const qc = new QueryClient();
    expect(await loaderClientOrgId(qc, null)).toBe(FRESH_ORG);
  });
});

describe("protected-route gate answer (verified-user-cache)", async () => {
  const { cachedVerifiedUser, rememberVerifiedUser, forgetVerifiedUser, VERIFIED_USER_TTL_MS } =
    await import("@/lib/auth/verified-user-cache");
  it("reuses the server's answer only for the same token, and only briefly", () => {
    forgetVerifiedUser();
    rememberVerifiedUser("tok-1", { id: "u1" }, 1_000);
    expect(cachedVerifiedUser("tok-1", 1_000 + 5_000)).toEqual({ id: "u1" });
    expect(cachedVerifiedUser("tok-2", 1_000 + 5_000)).toBeNull();
    expect(cachedVerifiedUser(null, 1_000)).toBeNull();
    expect(cachedVerifiedUser("tok-1", 1_000 + VERIFIED_USER_TTL_MS + 1)).toBeNull();
    rememberVerifiedUser(null, { id: "u1" });
    expect(cachedVerifiedUser("tok-1", 1_000)).toBeNull();
  });
});
