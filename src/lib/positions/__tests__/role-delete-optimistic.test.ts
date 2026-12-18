import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { removeRoleOptimistically } from "../role-archive";

const ORG = "org-1";

describe("removeRoleOptimistically (QA review 18 Dec, item 15)", () => {
  it("takes the role off every cached list at once, and the undo puts it back", () => {
    const qc = new QueryClient();
    const rows = [
      { id: "a", title: "Keep" },
      { id: "b", title: "Delete me" },
    ];
    qc.setQueryData(["client-positions", ORG], rows);
    qc.setQueryData(["client-positions", ORG, { status: "draft" }], rows);
    qc.setQueryData(["client-positions", "other-org"], rows);

    const undo = removeRoleOptimistically(qc, { orgId: ORG, positionId: "b" });
    expect(qc.getQueryData(["client-positions", ORG])).toEqual([{ id: "a", title: "Keep" }]);
    expect(qc.getQueryData(["client-positions", ORG, { status: "draft" }])).toEqual([
      { id: "a", title: "Keep" },
    ]);
    // Another workspace's list is never touched.
    expect(qc.getQueryData(["client-positions", "other-org"])).toBe(rows);

    undo();
    expect(qc.getQueryData(["client-positions", ORG])).toEqual(rows);
    expect(qc.getQueryData(["client-positions", ORG, { status: "draft" }])).toEqual(rows);
  });
});
