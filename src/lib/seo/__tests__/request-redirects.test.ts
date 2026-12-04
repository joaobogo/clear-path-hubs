import { describe, expect, it } from "vitest";
import { BLOG_REDIRECTS } from "@/content/blog-redirects";
import { LEGACY_REDIRECTS } from "@/config/legacy-redirects";
import { LEGACY_BOOKING_PATHS } from "@/config/booking";
import { INDUSTRY_SLUG_ALIASES } from "@/lib/marketing/industry-slug-aliases";
import { STATIC_PATHS } from "@/lib/seo/index-config";
import { isServedPublicPath, resolveLanguageRedirect } from "@/lib/seo/language-redirects";
import {
  DEAD_LANGUAGE_PREFIXES,
  MOVED_RESOURCE_GUIDES,
  canonicalHostnameFor,
  permanentRedirectStatus,
  resolvePathRedirect,
  resolveRequestRedirect,
  stripDeadLanguagePrefix,
} from "@/lib/seo/request-redirects";

/** Target as the middleware writes it into `location` (path + optional hash). */
function lang(path: string): string | null {
  const t = resolveLanguageRedirect(path);
  return t ? `${t.path}${t.hash ? `#${t.hash}` : ""}` : null;
}

/** The middleware's decision for a path, exactly as `src/start.ts` makes it. */
function decide(path: string) {
  return stripDeadLanguagePrefix(path) !== null
    ? resolveLanguageRedirect(path)
    : resolvePathRedirect(path);
}

/** A target is final when the middleware would let it through unchanged. */
function expectFinal(target: string) {
  expect(decide(target), `${target} is itself a redirect source (chain)`).toBeNull();
}

const RETIRED_BLOG = Object.keys(BLOG_REDIRECTS)[0]!;

describe("dead language folders", () => {
  it("strips the prefix to the English page", () => {
    expect(lang("/fr/how-it-works")).toBe("/how-it-works");
    expect(lang("/de/pricing")).toBe("/pricing");
    expect(lang("/ja/blog")).toBe("/blog");
  });

  it("sends the bare prefixes to the homepage", () => {
    for (const p of DEAD_LANGUAGE_PREFIXES) {
      expect(lang(`/${p}`), p).toBe("/");
      expect(lang(`/${p}/`), `${p}/`).toBe("/");
    }
    expect(lang("/de")).toBe("/");
  });

  it("covers every language named in the brief", () => {
    expect([...DEAD_LANGUAGE_PREFIXES].sort()).toEqual(
      ["ar", "da", "de", "es", "fr", "it", "ja", "ko", "nl", "pt"].sort(),
    );
  });

  it("does not touch paths that merely start with the same letters", () => {
    expect(stripDeadLanguagePrefix("/french")).toBeNull();
    expect(stripDeadLanguagePrefix("/delivery")).toBeNull();
    expect(stripDeadLanguagePrefix("/integrations")).toBeNull();
    expect(stripDeadLanguagePrefix("/esg")).toBeNull();
    expect(lang("/integrations")).toBeNull();
  });

  it("sends a retired blog slug to its final guide in ONE hop", () => {
    const target = BLOG_REDIRECTS[RETIRED_BLOG]!;
    expect(lang(`/es/blog/${RETIRED_BLOG}`)).toBe(`/blog/${target}`);
    expectFinal(`/blog/${target}`);
  });

  it("composes with the merged-page and booking tables", () => {
    expect(lang("/fr/platform")).toBe("/how-it-works#workspace");
    expect(lang("/de/trust")).toBe("/security");
    expect(lang("/it/book-a-call")).toBe("/contact");
    expect(lang("/pt/industries/tech")).toBe("/industries/technology");
    expect(lang("/nl/resources/recruiting-as-a-service")).toBe("/recruiting-as-a-service");
    expect(lang("/ko/pilot/intake")).toBe("/intake");
  });

  it("walks an unknown deep path up to the closest existing parent", () => {
    expect(lang("/fr/blog/no-such-post")).toBe("/blog");
    expect(lang("/de/blog/category/no-such-category")).toBe("/blog");
    expect(lang("/es/industries/no-such-industry/briefing")).toBe("/industries");
    expect(lang("/da/resources/no-such-guide")).toBe("/resources");
    expect(lang("/ar/jobs/not-a-role")).toBe("/jobs");
    expect(lang("/ja/compare/recruiting-agencies/extra")).toBe("/compare/recruiting-agencies");
    expect(lang("/fr/no/such/page")).toBe("/");
    expect(lang("/fr/admin/candidates")).toBe("/");
  });

  it("resolves a parent that is itself a redirect source, so the hop stays single", () => {
    expect(lang("/fr/industries/tech/unknown-child")).toBe("/industries/technology");
  });

  it("keeps a slugged role URL (the role page decides whether it is open)", () => {
    const slug = "account-executive-london-123e4567-e89b-42d3-a456-426614174000";
    expect(lang(`/fr/jobs/${slug}`)).toBe(`/jobs/${slug}`);
    // A bare uuid would 301 again on the role page, so it goes to the board.
    expect(lang("/fr/jobs/123e4567-e89b-42d3-a456-426614174000")).toBe("/jobs");
  });

  it("matches the prefix in any case and lower-cases the target", () => {
    expect(lang("/FR/How-It-Works")).toBe("/how-it-works");
    expect(lang("/De/")).toBe("/");
    expect(lang("/fr/pricing/")).toBe("/pricing");
  });

  it("never produces a chain: every target is final", () => {
    const samples = [
      "/fr/how-it-works",
      "/de",
      `/es/blog/${RETIRED_BLOG}`,
      "/fr/blog/no-such-post",
      "/fr/platform",
      "/fr/industries/tech/briefing",
      "/fr/Industries/Ecommerce",
      "/ja/BOOK",
    ];
    for (const p of DEAD_LANGUAGE_PREFIXES) {
      for (const path of STATIC_PATHS) samples.push(`/${p}${path === "/" ? "" : path}`);
    }
    for (const s of samples) {
      const t = resolveLanguageRedirect(s);
      expect(t, s).not.toBeNull();
      expectFinal(t!.path);
      expect(isServedPublicPath(t!.path) || t!.path === "/", `${s} -> ${t!.path}`).toBe(true);
    }
  });
});

describe("composed request redirects (one hop)", () => {
  it("applies the existing tables unchanged", () => {
    for (const [from, { to, hash }] of Object.entries(LEGACY_REDIRECTS)) {
      expect(resolvePathRedirect(from), from).toEqual(hash ? { path: to, hash } : { path: to });
    }
    for (const from of LEGACY_BOOKING_PATHS) {
      expect(resolvePathRedirect(from), from).toEqual({ path: "/contact" });
    }
    for (const [from, to] of Object.entries(BLOG_REDIRECTS)) {
      expect(resolvePathRedirect(`/blog/${from}`), from).toEqual({ path: `/blog/${to}` });
    }
    for (const [from, to] of Object.entries(INDUSTRY_SLUG_ALIASES)) {
      expect(resolvePathRedirect(`/industries/${from}`)).toEqual({ path: `/industries/${to}` });
      expect(resolvePathRedirect(`/industries/${from}/briefing`)).toEqual({
        path: `/industries/${to}/briefing`,
      });
    }
    for (const [from, to] of Object.entries(MOVED_RESOURCE_GUIDES)) {
      expect(resolvePathRedirect(`/resources/${from}`)).toEqual({ path: to });
    }
    expect(resolvePathRedirect("/industries/non-profit")).toEqual({ path: "/industries/nonprofit" });
    expect(resolvePathRedirect("/pilot/intake")).toEqual({ path: "/intake" });
  });

  it("folds case and a table into one hop (no chain through the case rule)", () => {
    expect(resolvePathRedirect("/TRUST")).toEqual({ path: "/security" });
    expect(resolvePathRedirect(`/Blog/${RETIRED_BLOG}`)).toEqual({
      path: `/blog/${BLOG_REDIRECTS[RETIRED_BLOG]}`,
    });
    expect(resolvePathRedirect("/Industries/Tech")).toEqual({ path: "/industries/technology" });
    expect(resolvePathRedirect("/PRICING")).toEqual({ path: "/pricing" });
  });

  it("drops a page's trailing slash with a 301 (the router's own is a temporary 307)", () => {
    expect(resolvePathRedirect("/pricing/")).toEqual({ path: "/pricing" });
    expect(resolvePathRedirect("/Pricing//")).toEqual({ path: "/pricing" });
    expect(resolvePathRedirect("/trust/")).toEqual({ path: "/security" });
    expect(resolvePathRedirect(`/blog/${RETIRED_BLOG}/`)).toEqual({
      path: `/blog/${BLOG_REDIRECTS[RETIRED_BLOG]}`,
    });
    expect(resolvePathRedirect("/")).toBeNull();
    for (const p of ["/api/public/intake/", "/lovable/email/", "/_serverFn/x/", "/.well-known/oauth/"]) {
      expect(resolvePathRedirect(p), p).toBeNull();
    }
  });

  it("leaves live and case-sensitive paths alone", () => {
    for (const p of ["/", "/pricing", "/jobs", "/blog", "/share/AbC", "/apply/received/X", "/api/Foo"]) {
      expect(resolvePathRedirect(p), p).toBeNull();
    }
  });

  it("has no chains or loops in any table", () => {
    const sources = [
      ...Object.keys(LEGACY_REDIRECTS),
      ...LEGACY_BOOKING_PATHS,
      ...Object.keys(BLOG_REDIRECTS).map((s) => `/blog/${s}`),
      ...Object.keys(INDUSTRY_SLUG_ALIASES).map((s) => `/industries/${s}`),
      ...Object.keys(MOVED_RESOURCE_GUIDES).map((s) => `/resources/${s}`),
      "/industries/non-profit",
      "/pilot/intake",
    ];
    for (const s of sources) {
      const t = resolvePathRedirect(s);
      expect(t, s).not.toBeNull();
      expect(t!.path).not.toBe(s);
      expectFinal(t!.path);
    }
  });

  it("only rewrites the www host of the canonical domain", () => {
    expect(canonicalHostnameFor("www.taasflow.com")).toBe("taasflow.com");
    expect(canonicalHostnameFor("taasflow.com")).toBeNull();
    expect(canonicalHostnameFor("preview.lovable.app")).toBeNull();
  });

  it("uses 301 for GET/HEAD and 308 otherwise", () => {
    expect(permanentRedirectStatus("GET")).toBe(301);
    expect(permanentRedirectStatus("HEAD")).toBe(301);
    expect(permanentRedirectStatus("POST")).toBe(308);
  });
});

describe("the request-level hop", () => {
  const O = "https://taasflow.com";

  it("preserves the query string", async () => {
    expect(await resolveRequestRedirect(`${O}/fr/how-it-works?utm_source=x&a=1`, "GET")).toEqual({
      status: 301,
      location: `${O}/how-it-works?utm_source=x&a=1`,
    });
    expect((await resolveRequestRedirect(`${O}/de?ref=old`, "GET"))?.location).toBe(`${O}/?ref=old`);
  });

  it("settles host, language prefix and table in a single response", async () => {
    expect((await resolveRequestRedirect(`https://www.taasflow.com/fr/trust?x=1`, "GET"))?.location).toBe(
      `${O}/security?x=1`,
    );
    expect((await resolveRequestRedirect(`https://www.taasflow.com/platform`, "GET"))?.location).toBe(
      `${O}/how-it-works#workspace`,
    );
    expect(
      (await resolveRequestRedirect(`${O}/es/blog/${RETIRED_BLOG}`, "GET"))?.location,
    ).toBe(`${O}/blog/${BLOG_REDIRECTS[RETIRED_BLOG]}`);
  });

  it("the location it sends is served without another redirect", async () => {
    for (const p of ["/fr/how-it-works", "/de", "/FR/Blog/Nope", `/Blog/${RETIRED_BLOG}`, "/BOOK"]) {
      const hop = await resolveRequestRedirect(`https://www.taasflow.com${p}`, "GET");
      expect(hop, p).not.toBeNull();
      expect(await resolveRequestRedirect(hop!.location, "GET"), `${p} -> ${hop!.location}`).toBeNull();
    }
  });

  it("serves live pages and keeps 308 for non-GET", async () => {
    expect(await resolveRequestRedirect(`${O}/pricing?x=1`, "GET")).toBeNull();
    expect(await resolveRequestRedirect(`${O}/api/public/intake`, "POST")).toBeNull();
    expect((await resolveRequestRedirect(`${O}/fr/contact`, "POST"))?.status).toBe(308);
  });
});
