/**
 * A public URL whose id is not a uuid names no record. Its route must answer
 * 404 before any server function runs: the functions validate `z.uuid()`, and
 * a thrown validator renders as a 500, which Search Console reports as a
 * server error on a URL anybody can type (`/jobs/foo`).
 */
import { describe, expect, it, vi } from "vitest";
import { isNotFound } from "@tanstack/react-router";
import { isUuid } from "@/lib/marketing/job-slug";

const getPublicPosition = vi.fn();
const getPositionClosure = vi.fn();
const getApplicationReceipt = vi.fn();
vi.mock("@/lib/jobs.functions", () => ({
  getPublicPosition: (a: unknown) => getPublicPosition(a),
  getPositionClosure: (a: unknown) => getPositionClosure(a),
  listPublicPositions: async () => [],
}));
vi.mock("@/lib/apply.functions", () => ({
  getApplicationReceipt: (a: unknown) => getApplicationReceipt(a),
  submitApplication: vi.fn(),
}));
vi.mock("@/lib/candidate/funnel-events.functions", () => ({ track: vi.fn() }));

type Loader = (ctx: { context: unknown; params: Record<string, string> }) => Promise<unknown>;
const loaderOf = (route: unknown) => (route as { options: { loader: Loader } }).options.loader;
const queryClient = {
  ensureQueryData: ({ queryFn }: { queryFn: () => unknown }) => Promise.resolve(queryFn()),
};

async function rejection(p: Promise<unknown>): Promise<unknown> {
  try {
    await p;
  } catch (e) {
    return e;
  }
  return undefined;
}

describe("malformed ids are 404, never 500", () => {
  it("isUuid accepts exactly one uuid", () => {
    expect(isUuid("123e4567-e89b-42d3-a456-426614174000")).toBe(true);
    expect(isUuid("foo")).toBe(false);
    expect(isUuid("title-123e4567-e89b-42d3-a456-426614174000")).toBe(false);
  });

  it("/jobs/<not-a-uuid>", async () => {
    const { Route } = await import("@/routes/jobs.$id.index");
    for (const id of ["foo", "account-executive", "123", "%27"]) {
      const err = await rejection(loaderOf(Route)({ context: { queryClient }, params: { id } }));
      expect(isNotFound(err), id).toBe(true);
    }
    expect(getPublicPosition).not.toHaveBeenCalled();
    expect(getPositionClosure).not.toHaveBeenCalled();
  });

  it("/jobs/<not-a-uuid>/apply", async () => {
    const { Route } = await import("@/routes/jobs.$id.apply");
    const err = await rejection(loaderOf(Route)({ context: { queryClient }, params: { id: "foo" } }));
    expect(isNotFound(err)).toBe(true);
    expect(getPublicPosition).not.toHaveBeenCalled();
  });

  it("/apply/received/<not-a-uuid>", async () => {
    const { Route } = await import("@/routes/apply.received.$applicationId");
    const err = await rejection(
      loaderOf(Route)({ context: { queryClient }, params: { applicationId: "foo" } }),
    );
    expect(isNotFound(err)).toBe(true);
    expect(getApplicationReceipt).not.toHaveBeenCalled();
  });

  it("a slugged role URL still reaches the lookup", async () => {
    getPublicPosition.mockResolvedValueOnce(null);
    getPositionClosure.mockResolvedValueOnce(null);
    const { Route } = await import("@/routes/jobs.$id.index");
    const err = await rejection(
      loaderOf(Route)({
        context: { queryClient },
        params: { id: "ae-london-123e4567-e89b-42d3-a456-426614174000" },
      }),
    );
    expect(isNotFound(err)).toBe(true);
    expect(getPublicPosition).toHaveBeenCalledWith({
      data: { id: "123e4567-e89b-42d3-a456-426614174000" },
    });
  });
});

describe("role page head follows whether the role takes applications", () => {
  const position = {
    id: "123e4567-e89b-42d3-a456-426614174000",
    title: "Account Executive",
    location: "London",
    headline: "",
    description: "Own a territory and close new business across the UK mid-market segment.",
    requirements: ["Closing experience"],
    preferred_requirements: [],
    employment_type: "full_time",
    work_model: "onsite",
    locations: [],
    published_at: "2026-11-01T09:00:00Z",
    application_deadline: null,
    organization_name: "Acme",
    organization_title_name: "Acme",
    organization_logo_url: null,
    openings: 1,
    syndicate: true,
    accepting_applications: true,
  };
  type Head = {
    meta?: Array<Record<string, string>>;
    links?: Array<Record<string, string>>;
    scripts?: Array<Record<string, string>>;
  };
  async function headFor(pos: typeof position): Promise<Head> {
    const { Route } = await import("@/routes/jobs.$id.index");
    const head = (Route.options as unknown as { head: (c: unknown) => Head }).head;
    return head({ loaderData: { closed: null, position: pos }, params: {} });
  }

  it("an open role is indexable, self-canonical and carries JobPosting", async () => {
    const h = await headFor(position);
    expect(h.meta?.some((m) => m.name === "robots")).toBe(false);
    expect(h.links).toEqual([
      {
        rel: "canonical",
        href: "https://taasflow.com/jobs/account-executive-london-123e4567-e89b-42d3-a456-426614174000",
      },
    ]);
    expect(h.scripts?.[0]?.children).toContain('"JobPosting"');
  });

  it("a paused or past-deadline role is noindex, follow with no JobPosting", async () => {
    const h = await headFor({ ...position, accepting_applications: false });
    expect(h.meta).toContainEqual({ name: "robots", content: "noindex, follow" });
    expect(h.scripts).toEqual([]);
  });
});
