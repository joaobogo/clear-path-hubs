/**
 * "Decline all" turns Google Analytics off completely (QA, Dec 2026).
 *
 * GA4 used to load on every public page in Consent Mode with storage denied,
 * whatever the visitor chose, and every event was still handed to gtag — so
 * after "Decline all" GA kept sending cookieless hits (page views, and its own
 * automatic events). An undecided visitor still gets that cookieless mode; an
 * explicit decline now means: no gtag.js request, the kill switch set, and no
 * event handed to it, even if it was already resident from earlier in the visit.
 *
 * RB2B is deliberately NOT covered here: it is always-on by the owner's
 * decision (see rb2b-always-on.test.ts).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CONSENT_STORAGE_KEY,
  CONSENT_VERSION,
  hasDeclinedAnalytics,
  writeConsent,
} from "@/lib/tracking/consent";
import { HEAD_BOOT_SNIPPETS, gaDisableFlag } from "@/lib/tracking/pixels";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function memoryStorage(initial: Record<string, string> = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
}

const stored = (analytics: boolean, method = analytics ? "accept_all" : "reject_all") => ({
  [CONSENT_STORAGE_KEY]: JSON.stringify({
    analytics,
    marketing: analytics,
    decidedAt: "2026-12-18T00:00:00.000Z",
    version: CONSENT_VERSION,
    method,
  }),
});

/** Runs the GA head snippet against a fake window; returns what it loaded. */
function runHeadSnippet(storage: Record<string, string>, pathname = "/pricing") {
  const code = HEAD_BOOT_SNIPPETS.find((s) => s.key === "ga4")!.children;
  const appended: string[] = [];
  const win: Record<string, unknown> = { localStorage: memoryStorage(storage) };
  const doc = {
    createElement: () => ({
      setAttribute() {},
      set src(v: string) {
        appended.push(v);
      },
    }),
    head: { appendChild() {} },
  };
  new Function("window", "document", "location", `with (window) { ${code} }`)(win, doc, {
    pathname,
  });
  return { appended, win };
}

describe("the GA head snippet", () => {
  it("does not request gtag.js after Decline all, and sets the kill switch", () => {
    const { appended, win } = runHeadSnippet(stored(false));
    expect(appended).toEqual([]);
    expect(win[gaDisableFlag()]).toBe(true);
    expect(win.gtag).toBeUndefined();
    expect(win.dataLayer).toBeUndefined();
  });

  it("also stays off for a saved choice with analytics unticked", () => {
    const { appended } = runHeadSnippet(stored(false, "granular"));
    expect(appended).toEqual([]);
  });

  it("still boots cookieless for an undecided visitor (Consent Mode, storage denied)", () => {
    const { appended, win } = runHeadSnippet({});
    expect(appended).toHaveLength(1);
    expect(appended[0]).toContain("googletagmanager.com/gtag/js");
    const consentDefault = (win.dataLayer as IArguments[]).find((a) => a[0] === "consent");
    expect(consentDefault?.[2]).toMatchObject({ analytics_storage: "denied" });
  });

  it("boots after Accept all", () => {
    expect(runHeadSnippet(stored(true)).appended).toHaveLength(1);
  });

  it("ignores a decision from an older consent version, and unreadable storage", () => {
    const old = {
      [CONSENT_STORAGE_KEY]: JSON.stringify({ analytics: false, marketing: false, version: 0 }),
    };
    expect(runHeadSnippet(old).appended).toHaveLength(1);
    expect(runHeadSnippet({ [CONSENT_STORAGE_KEY]: "{not json" }).appended).toHaveLength(1);
  });
});

/** A browser-ish global where `window` is the global object, as in a page. */
function stubPage(storage: Record<string, string> = {}) {
  const g = globalThis as unknown as Record<string, unknown>;
  const gtag = vi.fn();
  vi.stubGlobal("localStorage", memoryStorage(storage));
  vi.stubGlobal("location", {
    pathname: "/pricing",
    href: "https://taasflow.com/pricing",
    hostname: "taasflow.com",
  });
  vi.stubGlobal("document", {
    cookie: "",
    querySelector: () => null,
    querySelectorAll: () => [],
    createElement: () => ({ setAttribute() {} }),
    head: { appendChild() {} },
  });
  vi.stubGlobal("addEventListener", () => {});
  vi.stubGlobal("removeEventListener", () => {});
  vi.stubGlobal("dispatchEvent", () => true);
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("gtag", gtag);
  vi.stubGlobal("dataLayer", []);
  return { g, gtag };
}

describe("a GA copy already resident when the visitor declines", () => {
  it("is switched off and handed no more events", async () => {
    vi.resetModules();
    const { g, gtag } = stubPage();
    const consent = await import("@/lib/tracking/consent");
    const pixels = await import("@/lib/tracking/pixels");

    // Undecided, outside the opt-in regions: events reach GA.
    vi.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions").mockReturnValue({
      timeZone: "America/New_York",
    } as Intl.ResolvedDateTimeFormatOptions);
    pixels.trackEvent("cta_click", { cta: "before" });
    expect(gtag.mock.calls.some((c) => c[0] === "event")).toBe(true);

    gtag.mockClear();
    consent.writeConsent({ analytics: false, marketing: false }, "reject_all");
    pixels.initializeTrackers();

    expect(g[pixels.gaDisableFlag()]).toBe(true);
    expect(gtag).toHaveBeenCalledWith(
      "consent",
      "update",
      expect.objectContaining({ analytics_storage: "denied" }),
    );

    gtag.mockClear();
    (g.dataLayer as unknown[]).length = 0;
    pixels.trackEvent("cta_click", { cta: "after" });
    pixels.trackPageView({ page_path: "/jobs", page_location: "https://taasflow.com/jobs" });
    expect(gtag.mock.calls.filter((c) => c[0] === "event")).toEqual([]);
    expect(g.dataLayer).toEqual([]);
  });

  it("comes back if the visitor later allows analytics", async () => {
    vi.resetModules();
    const { g } = stubPage(stored(false));
    const consent = await import("@/lib/tracking/consent");
    const pixels = await import("@/lib/tracking/pixels");
    pixels.initializeTrackers();
    expect(g[pixels.gaDisableFlag()]).toBe(true);

    consent.writeConsent({ analytics: true, marketing: true }, "accept_all");
    pixels.initializeTrackers();
    expect(g[pixels.gaDisableFlag()]).toBe(false);
  });
});

describe("hasDeclinedAnalytics", () => {
  it("is true only for an explicit analytics decline", () => {
    vi.stubGlobal("window", { localStorage: memoryStorage(), dispatchEvent: () => true });
    expect(hasDeclinedAnalytics()).toBe(false);
    writeConsent({ analytics: true, marketing: false }, "granular");
    expect(hasDeclinedAnalytics()).toBe(false);
    writeConsent({ analytics: false, marketing: true }, "granular");
    expect(hasDeclinedAnalytics()).toBe(true);
    writeConsent({ analytics: false, marketing: false }, "reject_all");
    expect(hasDeclinedAnalytics()).toBe(true);
  });
});
