import { afterEach, describe, expect, it, vi } from "vitest";
import { buildSitemapXml, DYNAMIC_SITEMAP_CHILDREN } from "@/lib/seo/index-config";
import {
  buildJobsSitemapXml,
  collectJobEntries,
  deadlinePassed,
  jobsSitemapResponse,
  newestJobLastmod,
  type SitemapJob,
} from "@/lib/seo/jobs-sitemap";
import { buildJobSlug } from "@/lib/marketing/job-slug";

const NOW = new Date("2026-12-04T12:00:00Z");

const OPEN: SitemapJob = {
  id: "123e4567-e89b-42d3-a456-426614174000",
  title: "Senior Account Executive",
  location: "London, United Kingdom",
  published_at: "2026-11-01T09:00:00+00:00",
  updated_at: "2026-11-20T10:30:00.123456+00:00",
  application_deadline: null,
};
const NO_UPDATE: SitemapJob = {
  id: "223e4567-e89b-42d3-a456-426614174000",
  title: "Billing Specialist",
  location: null,
  published_at: "2026-10-02T09:00:00+00:00",
  updated_at: null,
};
const CLOSING_TODAY: SitemapJob = {
  id: "323e4567-e89b-42d3-a456-426614174000",
  title: "Ops Lead",
  location: "Remote",
  published_at: "2026-11-01T09:00:00Z",
  application_deadline: "2026-12-04",
};
const PAST_DEADLINE: SitemapJob = {
  id: "423e4567-e89b-42d3-a456-426614174000",
  title: "Closed Role",
  location: "Lisbon",
  published_at: "2026-09-01T09:00:00Z",
  application_deadline: "2026-11-30",
};

describe("job sitemap entries", () => {
  it("lists each open role at the canonical slug the role page serves", () => {
    const paths = collectJobEntries([OPEN, NO_UPDATE], NOW).map((e) => e.path);
    expect(paths).toEqual([`/jobs/${buildJobSlug(OPEN)}`, `/jobs/${buildJobSlug(NO_UPDATE)}`]);
    expect(paths[0]).toBe(
      "/jobs/senior-account-executive-london-united-kingdom-123e4567-e89b-42d3-a456-426614174000",
    );
  });

  it("uses the row's real dates for lastmod and never invents one", () => {
    const [open, noUpdate] = collectJobEntries([OPEN, NO_UPDATE], NOW);
    expect(open!.lastmod).toBe(OPEN.updated_at);
    expect(noUpdate!.lastmod).toBe(NO_UPDATE.published_at);
    const undated = collectJobEntries([{ ...NO_UPDATE, published_at: null }], NOW);
    expect(undated[0]!.lastmod).toBeUndefined();
    expect(buildJobsSitemapXml([{ ...NO_UPDATE, published_at: null }], NOW)).not.toContain(
      "<lastmod>",
    );
  });

  it("excludes a role whose closing date has passed, keeps one closing today", () => {
    expect(deadlinePassed("2026-11-30", NOW)).toBe(true);
    expect(deadlinePassed("2026-12-04", NOW)).toBe(false);
    expect(deadlinePassed(null, NOW)).toBe(false);
    expect(deadlinePassed("not a date", NOW)).toBe(false);
    const paths = collectJobEntries([CLOSING_TODAY, PAST_DEADLINE], NOW).map((e) => e.path);
    expect(paths).toEqual([`/jobs/${buildJobSlug(CLOSING_TODAY)}`]);
  });

  it("emits a valid urlset with no duplicates, changefreq or priority", () => {
    const xml = buildJobsSitemapXml([OPEN, OPEN, NO_UPDATE], NOW);
    expect(xml).toContain("<urlset");
    expect(xml.match(/<url>/g)).toHaveLength(2);
    expect(xml).toContain(`<loc>https://taasflow.com/jobs/${buildJobSlug(OPEN)}</loc>`);
    expect(xml).not.toContain("<changefreq>");
    expect(xml).not.toContain("<priority>");
  });

  it("an empty board is an empty urlset", () => {
    const xml = buildJobsSitemapXml([], NOW);
    expect(xml).toContain("<urlset");
    expect(xml).not.toContain("<url>");
  });

  it("gives the index the newest open role's date", () => {
    expect(newestJobLastmod([NO_UPDATE, OPEN, PAST_DEADLINE], NOW)).toBe(OPEN.updated_at);
    expect(newestJobLastmod([], NOW)).toBeUndefined();
  });
});

describe("sitemap index", () => {
  it("lists /sitemap-jobs.xml, with a lastmod only when one was read", () => {
    expect(DYNAMIC_SITEMAP_CHILDREN.map((c) => c.path)).toContain("/sitemap-jobs.xml");
    const without = buildSitemapXml();
    expect(without).toContain("<loc>https://taasflow.com/sitemap-jobs.xml</loc>");
    const withDate = buildSitemapXml({ "/sitemap-jobs.xml": "2026-11-20T10:30:00Z" });
    expect(withDate).toMatch(
      /<loc>https:\/\/taasflow\.com\/sitemap-jobs\.xml<\/loc>\n\s*<lastmod>2026-11-20T10:30:00Z<\/lastmod>/,
    );
  });
});

describe("/sitemap-jobs.xml response", () => {
  it("serves XML with a short public cache", async () => {
    const res = await jobsSitemapResponse(async () => [OPEN], NOW);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("application/xml");
    expect(res.headers.get("cache-control")).toBe("public, max-age=900");
    expect(await res.text()).toContain(buildJobSlug(OPEN));
  });

  it("answers 503 with Retry-After when the roles cannot be read (never an empty list)", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await jobsSitemapResponse(async () => {
      throw new Error("db down");
    }, NOW);
    expect(res.status).toBe(503);
    expect(res.headers.get("retry-after")).toBe("600");
    expect(await res.text()).not.toContain("<urlset");
    spy.mockRestore();
  });
});

const listPublicPositions = vi.fn();
vi.mock("@/lib/jobs.functions", () => ({ listPublicPositions: () => listPublicPositions() }));

type Handlers = { GET: (ctx: { request: Request }) => Promise<Response> };
function handlersOf(route: unknown): Handlers {
  return (route as { options: { server: { handlers: Handlers } } }).options.server.handlers;
}

describe("the routes", () => {
  afterEach(() => listPublicPositions.mockReset());

  it("/sitemap-jobs.xml lists exactly the board's open roles", async () => {
    listPublicPositions.mockResolvedValue([OPEN, PAST_DEADLINE]);
    const { Route } = await import("@/routes/sitemap-jobs[.]xml");
    const res = await handlersOf(Route).GET({
      request: new Request("https://taasflow.com/sitemap-jobs.xml"),
    });
    expect(res.status).toBe(200);
    const xml = await res.text();
    expect(xml).toContain(buildJobSlug(OPEN));
    // Past its closing date: still on the list the board reads, never in the sitemap.
    expect(xml).not.toContain(PAST_DEADLINE.id);
  });

  it("/sitemap-jobs.xml is 503 when the board read fails", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    listPublicPositions.mockRejectedValue(new Error("db down"));
    const { Route } = await import("@/routes/sitemap-jobs[.]xml");
    const res = await handlersOf(Route).GET({
      request: new Request("https://taasflow.com/sitemap-jobs.xml"),
    });
    expect(res.status).toBe(503);
    spy.mockRestore();
  });

  it("/sitemap.xml points at the jobs child and survives a failed read", async () => {
    const { Route } = await import("@/routes/sitemap[.]xml");
    listPublicPositions.mockResolvedValue([OPEN]);
    const ok = await (await handlersOf(Route).GET({ request: new Request("https://taasflow.com/sitemap.xml") })).text();
    expect(ok).toContain("https://taasflow.com/sitemap-jobs.xml");
    expect(ok).toContain(`<lastmod>${OPEN.updated_at}</lastmod>`);
    listPublicPositions.mockRejectedValue(new Error("db down"));
    const res = await handlersOf(Route).GET({ request: new Request("https://taasflow.com/sitemap.xml") });
    expect(res.status).toBe(200);
    expect(await res.text()).toContain("https://taasflow.com/sitemap-jobs.xml");
  });
});
