import { describe, expect, it } from "vitest";
import { toRouterLink } from "../notifications/client-link";

describe("bell links keep their #section", () => {
  it("plain path", () => {
    expect(toRouterLink("/client/candidates")).toEqual({ to: "/client/candidates" });
  });
  it("query only", () => {
    expect(toRouterLink("/client/candidates?view=board&stage=offer")).toEqual({
      to: "/client/candidates",
      search: { view: "board", stage: "offer" },
    });
  });
  it("hash only: the path stays a route", () => {
    expect(toRouterLink("/client/positions/p1#information-needed")).toEqual({
      to: "/client/positions/p1",
      hash: "information-needed",
    });
  });
  it("query and hash: the hash never leaks into a search value", () => {
    expect(toRouterLink("/client/candidates/c1?tab=score#sec-coverage")).toEqual({
      to: "/client/candidates/c1",
      search: { tab: "score" },
      hash: "sec-coverage",
    });
  });
  it("empty hash is dropped", () => {
    expect(toRouterLink("/client#")).toEqual({ to: "/client" });
  });
});
