/**
 * /savings wiring that no render test would catch: the sitemap lists it, the
 * analytics page_location never carries its query string, and the copy-link
 * event carries no calculator values.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { collectSitemapEntries } from "@/lib/seo/index-config";
import { REDACT_QUERY_PATHS, isRedactedQueryPath, redactPageLocation } from "@/lib/tracking/pixels";
import { copyLinkEventParams } from "@/components/marketing/savings/share-bar";

const src = (rel: string) => readFileSync(join(process.cwd(), rel), "utf8");

describe("/savings in the sitemap", () => {
  it("is listed once", () => {
    const paths = collectSitemapEntries().map((e) => e.path);
    expect(paths.filter((p) => p === "/savings")).toHaveLength(1);
  });

  it("is linked from the HTML sitemap and the footer", () => {
    expect(src("src/routes/sitemap.tsx")).toContain('to: "/savings"');
    expect(src("src/config/public-navigation.ts")).toContain('to: "/savings"');
  });
});

describe("analytics never sees a /savings query string", () => {
  it("strips the query on /savings", () => {
    expect(REDACT_QUERY_PATHS).toContain("/savings");
    expect(redactPageLocation("https://taasflow.com/savings?for=Acme&name=Sarah&pos=5")).toBe(
      "https://taasflow.com/savings",
    );
    expect(redactPageLocation("https://taasflow.com/Savings/?fee=25")).toBe("https://taasflow.com/Savings/");
    expect(isRedactedQueryPath("/savings")).toBe(true);
  });

  it("leaves other pages alone", () => {
    expect(redactPageLocation("https://taasflow.com/pricing?x=1")).toBe("https://taasflow.com/pricing?x=1");
    expect(isRedactedQueryPath("/savings-guide")).toBe(false);
  });

  it("is applied where page_view is built and where every event is sent", () => {
    expect(src("src/components/analytics/tracking-route-observer.tsx")).toMatch(/page_location:\s*redactPageLocation\(/);
    const pixels = src("src/lib/tracking/pixels.ts");
    expect(pixels).toMatch(/function send\([^)]*\)\s*\{\s*const payload = redactLocationForCurrentPage\(/);
    expect(pixels).toContain('window.gtag?.("set", { page_location: bare })');
  });
});

describe("copy link event", () => {
  it("carries where it happened and no values", () => {
    const params = copyLinkEventParams();
    expect(Object.keys(params).sort()).toEqual(["page_path", "surface"]);
    expect(params.page_path).toBe("/savings");
    for (const key of ["pos", "hires", "salary", "fee", "for", "name", "page_location"]) {
      expect(params).not.toHaveProperty(key);
    }
  });
});
