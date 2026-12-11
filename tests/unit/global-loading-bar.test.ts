import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, describe, expect, it } from "vitest";
import { isBackgroundPoll, LOADING_BAR_MAX_MS } from "@/components/ds/global-loading-bar-rules";

// The workspace loading bar counts in-flight reads. Scheduled polls of data
// already on screen (notification bell, status banner, undo window...) must not
// count, or the bar keeps reappearing and the page looks like it never loads.

const clients: QueryClient[] = [];
const unsubs: Array<() => void> = [];
afterEach(() => {
  unsubs.splice(0).forEach((u) => u());
  clients.splice(0).forEach((c) => c.clear());
});

function observe(
  qc: QueryClient,
  key: string,
  opts: { refetchInterval?: number | false; fn?: () => Promise<unknown> },
) {
  const obs = new QueryObserver(qc, {
    queryKey: [key],
    queryFn: opts.fn ?? (async () => key),
    refetchInterval: opts.refetchInterval,
  });
  unsubs.push(obs.subscribe(() => {}));
  return qc.getQueryCache().find({ queryKey: [key] })!;
}

const never = () => new Promise<never>(() => {});
const counted = (qc: QueryClient) => qc.isFetching({ predicate: (q) => !isBackgroundPoll(q) });

describe("global loading bar: what counts as loading", () => {
  it("does not count a scheduled refetch of data already on screen", async () => {
    const qc = new QueryClient();
    clients.push(qc);
    let calls = 0;
    const q = observe(qc, "bell", {
      refetchInterval: 60_000,
      fn: () => (++calls === 1 ? Promise.resolve("first") : never()),
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(q.state.data).toBe("first");
    expect(isBackgroundPoll(q)).toBe(true);

    void q.fetch().catch(() => {});
    expect(qc.isFetching()).toBe(1); // the poll is in flight...
    expect(counted(qc)).toBe(0); // ...but the bar ignores it
  });

  it("still counts the first load of a polling query (no data yet)", () => {
    const qc = new QueryClient();
    clients.push(qc);
    const q = observe(qc, "status", { refetchInterval: 60_000, fn: never });
    expect(q.state.data).toBeUndefined();
    expect(isBackgroundPoll(q)).toBe(false);
    expect(counted(qc)).toBe(1);
  });

  it("counts a non-polling read, with or without data", async () => {
    const qc = new QueryClient();
    clients.push(qc);
    const q = observe(qc, "list", {});
    await qc.fetchQuery({ queryKey: ["list"], queryFn: async () => [1] });
    expect(isBackgroundPoll(q)).toBe(false);
    void qc.fetchQuery({ queryKey: ["list"], queryFn: never, staleTime: 0 }).catch(() => {});
    expect(counted(qc)).toBe(1);
  });

  it("caps how long the bar can stay up", () => {
    expect(LOADING_BAR_MAX_MS).toBeGreaterThan(0);
    expect(LOADING_BAR_MAX_MS).toBeLessThanOrEqual(20_000);
  });
});
