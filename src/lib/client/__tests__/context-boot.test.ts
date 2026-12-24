import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  bootExtrasFrom,
  ORG_BOOT_COLUMNS,
  ORG_CONTEXT_COLUMNS,
  orgSelectColumns,
} from "@/lib/client/context-boot";
import { appFramePageShape } from "@/components/workspace/app-frame-steps";

const src = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

describe("workspace context in one round trip (wave 5 cold load)", () => {
  it("adds the embeds only when asked", () => {
    expect(orgSelectColumns(false)).toBe(ORG_CONTEXT_COLUMNS);
    expect(orgSelectColumns(true)).toBe(`${ORG_CONTEXT_COLUMNS}, ${ORG_BOOT_COLUMNS}`);
    // Many-to-one parent (FK column embed), one-to-many roles.
    expect(ORG_BOOT_COLUMNS).toContain("parent:parent_organization_id(name)");
    expect(ORG_BOOT_COLUMNS).toContain("positions(id)");
  });

  it("reads the embedded fields", () => {
    expect(
      bootExtrasFrom({
        id: "o",
        parent_organization_id: "p",
        parent: { name: "Parent Co" },
        positions: [{ id: "r" }],
        is_demo: true,
        client_experience_v2: true,
      }),
    ).toEqual({ parentName: "Parent Co", hasRoles: true, isDemo: true, experienceV2: true });
    expect(
      bootExtrasFrom({ id: "o", parent_organization_id: null, parent: null, positions: [], is_demo: null, client_experience_v2: null }),
    ).toEqual({ parentName: null, hasRoles: false, isDemo: false, experienceV2: false });
  });

  it("a parent the caller cannot read stays unnamed", () => {
    expect(bootExtrasFrom({ parent_organization_id: "p", parent: null, positions: [], is_demo: false })?.parentName).toBeNull();
  });

  it("returns null without the embeds, so the separate reads run", () => {
    expect(bootExtrasFrom(null)).toBeNull();
    expect(bootExtrasFrom({ id: "o", name: "Plain" })).toBeNull();
    expect(bootExtrasFrom({ id: "o", is_demo: false })).toBeNull();
  });

  it("an unknown look stays unknown", () => {
    expect(bootExtrasFrom({ is_demo: false, positions: [] })?.experienceV2).toBeNull();
  });

  it("getClientContext asks for the embeds and keeps the old reads as fallback", () => {
    const fns = src("src/lib/client-context.functions.ts");
    expect(fns).toMatch(/resolveContext\(context\.supabase, context\.userId, data\.orgId, \{ withBoot: true \}\)/);
    expect(fns).toMatch(/bootExtrasFrom\(active\.organizations\)/);
    expect(fns).toMatch(/readBootExtrasSeparately/);
    const shared = src("src/lib/client-shared.server.ts");
    // An error with the embeds falls back to the plain read.
    expect(shared).toMatch(/if \(error && withBoot\)/);
  });
});

describe("cold-load frame draws the opened client page", () => {
  it("picks the page's shape from the path", () => {
    expect(appFramePageShape("/client")).toBe("overview");
    expect(appFramePageShape("/client/")).toBe("overview");
    expect(appFramePageShape("/client/positions")).toBe("list");
    expect(appFramePageShape("/client/candidates")).toBe("list");
    expect(appFramePageShape("/client/positions/new")).toBe("list");
    expect(appFramePageShape("/client/positions/abc")).toBe("detail");
    expect(appFramePageShape("/client/candidates/abc")).toBe("detail");
    expect(appFramePageShape("/admin")).toBeNull();
    expect(appFramePageShape("/clients")).toBeNull();
    expect(appFramePageShape("")).toBeNull();
  });
});
