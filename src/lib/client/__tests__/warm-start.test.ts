import { beforeEach, describe, expect, it } from "vitest";
import { clearWarm, readWarm, warmKeys, writeWarm } from "@/lib/client/warm-start";

// A minimal in-memory localStorage: the suite runs in node.
const mem = new Map<string, string>();
const fakeStorage = {
  get length() {
    return mem.size;
  },
  key: (i: number) => Array.from(mem.keys())[i] ?? null,
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
};
(globalThis as unknown as { window: unknown }).window = { localStorage: fakeStorage };

describe("warm start", () => {
  beforeEach(() => window.localStorage.clear());
  it("remembers a value with its user and reads it back", () => {
    writeWarm(warmKeys.context(null), "u1", { a: 1 });
    expect(readWarm(warmKeys.context(null))).toMatchObject({ userId: "u1", data: { a: 1 } });
  });
  it("never writes without a user", () => {
    writeWarm(warmKeys.context(null), null, { a: 1 });
    expect(readWarm(warmKeys.context(null))).toBeNull();
  });
  it("clears other users' entries and keeps the current user's", () => {
    writeWarm(warmKeys.context(null), "u1", 1);
    writeWarm(warmKeys.experience("o"), "u2", 2);
    clearWarm("u2");
    expect(readWarm(warmKeys.context(null))).toBeNull();
    expect(readWarm(warmKeys.experience("o"))?.data).toBe(2);
    clearWarm();
    expect(readWarm(warmKeys.experience("o"))).toBeNull();
  });
  it("expires after 7 days", () => {
    window.localStorage.setItem(
      "tf.warm.v1:x",
      JSON.stringify({ u: "u1", at: Date.now() - 8 * 86_400_000, d: 1 }),
    );
    expect(readWarm("x")).toBeNull();
  });
});
