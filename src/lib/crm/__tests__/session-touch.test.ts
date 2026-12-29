import { afterEach, describe, expect, it, vi } from "vitest";
import { applySchema } from "@/lib/apply-schema";

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => (m.has(k) ? m.get(k)! : null),
    key: (i) => Array.from(m.keys())[i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

function setUrl(href: string) {
  (globalThis as any).window.location = new URL(href);
}

describe("outreach campaign survives navigation to the apply form", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("keeps utm_campaign from the tagged job link after moving to /apply", async () => {
    const win: any = {
      localStorage: memoryStorage(),
      sessionStorage: memoryStorage(),
      location: new URL("https://taasflow.com/jobs/ops-manager?utm_source=li&utm_campaign=E135"),
      crypto: globalThis.crypto,
    };
    vi.stubGlobal("window", win);
    vi.stubGlobal("document", { referrer: "" });
    const { captureFirstTouch, getAttribution } = await import("@/lib/crm/attribution");

    captureFirstTouch();
    setUrl("https://taasflow.com/jobs/ops-manager/apply");
    const a = getAttribution();
    expect(a.utm_source).toBe("li");
    expect(a.utm_campaign).toBe("E135");
  });

  it("a newer tagged link in the same session wins over the first touch", async () => {
    const win: any = {
      localStorage: memoryStorage(),
      sessionStorage: memoryStorage(),
      location: new URL("https://taasflow.com/?utm_source=google&utm_campaign=brand"),
      crypto: globalThis.crypto,
    };
    vi.stubGlobal("window", win);
    vi.stubGlobal("document", { referrer: "" });
    const { captureFirstTouch, getAttribution } = await import("@/lib/crm/attribution");

    captureFirstTouch();
    setUrl("https://taasflow.com/jobs/gtm?utm_source=li&utm_campaign=E049");
    captureFirstTouch();
    setUrl("https://taasflow.com/jobs/gtm/apply");
    const a = getAttribution();
    expect(a.utm_campaign).toBe("E049");
    expect(a.first_touch_campaign).toBe("brand");
  });

  it("the apply schema accepts the attribution block and allows it to be absent", () => {
    const shape = (applySchema as any).shape ?? (applySchema as any)._def?.schema?.shape;
    const attr = shape.attribution;
    expect(attr.safeParse(undefined).success).toBe(true);
    expect(attr.safeParse({ utm_source: "li", utm_campaign: "E135", landing_page: null }).success).toBe(true);
  });
});
