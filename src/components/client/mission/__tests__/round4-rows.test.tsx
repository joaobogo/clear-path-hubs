import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, ...rest }: { children?: unknown; to?: string; [k: string]: unknown }) => {
    const { params: _p, search: _s, preload: _pr, ...attrs } = rest as Record<string, unknown>;
    return <a href={String(to)} {...(attrs as object)}>{children as never}</a>;
  },
  useRouter: () => undefined,
  useNavigate: () => () => {},
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => async () => ({}) }));
vi.mock("@/lib/client-positions.functions", () => ({
  deleteWorkspacePosition: () => {},
  restoreWorkspacePosition: () => {},
  getClientPositions: () => {},
}));

import { roleStatusTone } from "@/lib/client-role-status-tone";
import {
  ROW_COLLAPSE_MS,
  rowDotTone,
  rowHoverKind,
  rowStage,
} from "@/components/client/mission/roles-list-model";
import { MissionRolesList } from "@/components/client/mission/roles-list";
import {
  unreadMessagesTotal,
  waitingOnYouTotal,
  workspaceInitials,
  workspaceRoleLabel,
} from "@/components/client/mission/workspace-pill-model";
import { appFrameNavRows } from "@/components/workspace/app-frame-loader";
import { compactBandHeadline } from "@/components/client/candidate-score-badge";
import { roleCardModel } from "@/lib/client/mission-role-card";

const progress = (currentIndex: number) => ({
  steps: [0, 1, 2, 3, 4].map((i) => ({ key: "x", label: "x", hint: "", state: "done", enteredAt: null, daysInStage: null, dateAnomaly: false, i })),
  currentIndex,
  currentLabel: ["Briefed", "Sourcing", "Screening", "Shortlist", "Offer"][currentIndex],
  currentEnteredAt: null,
  inactive: false,
  daysInCurrentStage: null,
  caption: "",
});

const row = (over: Record<string, unknown> = {}) =>
  ({
    id: "p1",
    title: "Senior Backend Engineer",
    status: "active",
    location: "Lisbon",
    submitted_at: null,
    approved_at: null,
    updated_at: null,
    kpis: { delivered: 0, top: 0, shortlisted: 0, interviewing: 0, offers: 0, hires: 0, active_positions: 1, waiting_on_you: 0 },
    pipeline_line: null,
    progress: progress(2),
    client_status: { key: "active", label: "Active" },
    next_milestone: null,
    action_required: null,
    ...over,
  }) as never;

const render = (rows: never[], orgId: string | null = "org-1") =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <MissionRolesList rows={rows} restoreOrgId={orgId} />
    </QueryClientProvider>,
  );

describe("one status palette (#14)", () => {
  it("blue = progress, hollow = not running yet, amber = paused, grey = closed", () => {
    expect(roleStatusTone({ status: "active", clientStatusKey: "active" })).toBe("progress");
    expect(roleStatusTone({ status: "draft", clientStatusKey: "draft" })).toBe("setup");
    expect(roleStatusTone({ status: "submitted", clientStatusKey: "under_review" })).toBe("setup");
    expect(roleStatusTone({ status: "paused" })).toBe("paused");
    expect(roleStatusTone({ status: "archived", clientStatusKey: "active" })).toBe("closed");
    // Same role, same colour, whichever workspace it sits in.
    expect(rowDotTone(row())).toBe("progress");
  });
  it("the Overview stage bar is blue for progress, not green", () => {
    const m = roleCardModel({
      position_id: "r1",
      title: "x",
      waiting_on_you: 4,
      stage_index: 2,
      stage_count: 5,
    } as never);
    expect(m.stage?.tone).toBe("cyan");
  });
});

describe("Roles rows · stage wording", () => {
  it("a draft is not Briefed", () => {
    const s = rowStage(row({ status: "draft", client_status: { key: "draft", label: "Draft" }, progress: progress(0) }));
    expect(s).toMatchObject({ label: "Draft · not sent yet", lit: 0 });
    expect(rowStage(row({ status: "archived", progress: progress(0) }))?.label).toBe("Archived");
    expect(rowStage(row())).toMatchObject({ label: "Screening", lit: 3, total: 5 });
  });
  it("hover icons lead somewhere: trash on a deletable draft, nothing on archived", () => {
    expect(rowHoverKind(row({ status: "draft" }), true)).toBe("trash");
    expect(rowHoverKind(row({ status: "draft" }), false)).toBe("none");
    expect(rowHoverKind(row({ status: "archived" }), true)).toBe("none");
    expect(rowHoverKind(row(), false)).toBe("pipeline");
    expect(ROW_COLLAPSE_MS).toBe(180);
  });
});

describe("Roles rows · fixed action slot (spec 4, #1)", () => {
  it("archived: Restore and the … menu in the slot; Delete permanently is never a visible button", () => {
    const html = render([row({ status: "archived", client_status: { key: "closed", label: "Closed" } })]);
    const slot = html.slice(html.indexOf('data-role-row-slot="true"'));
    expect(slot).toContain("Restore");
    expect(slot).toContain('data-role-row-more="true"');
    expect(html).not.toContain("Delete permanently");
    // The hover column sits before (left of) the slot.
    expect(html.indexOf('data-role-card-actions="true"')).toBeLessThan(html.indexOf('data-role-row-slot="true"'));
    const hover = html.slice(html.indexOf('data-role-card-actions="true"'), html.indexOf('data-role-row-slot="true"'));
    expect(hover).not.toMatch(/<button|<a /);
  });
  it("draft: a trash icon in the hover column, Finish role in the slot", () => {
    const html = render([row({ status: "draft", client_status: { key: "draft", label: "Draft" } })]);
    const hover = html.slice(html.indexOf('data-role-card-actions="true"'), html.indexOf('data-role-row-slot="true"'));
    expect(hover).toContain('data-qa-action="role-delete-draft"');
    expect(hover).not.toContain("/client/candidates");
    expect(html).toContain("Finish role");
    expect(html).not.toContain("Briefed");
  });
  it("a viewer (no edit seat) gets no trash", () => {
    const html = render([row({ status: "draft" })], null);
    expect(html).not.toContain("role-delete-draft");
  });
  it("CSS: the slot is 200px, hover icons in their own column, hidden icons take no clicks", () => {
    const css = readFileSync("src/styles/mission-control.css", "utf8");
    expect(css).toContain("grid-template-columns: 10px minmax(0, 1fr) 168px 80px 200px;");
    expect(css).toMatch(/\.tf-mc \.mc-role-row__hover \{ pointer-events: none; \}/);
    expect(css).toMatch(/\[data-collapsing="true"\] \{[\s\S]*?transition: max-height 180ms/);
  });
});

describe("sidebar (spec 5)", () => {
  it("workspace pill words", () => {
    expect(workspaceInitials("Northwind Talent")).toBe("NT");
    expect(workspaceInitials("TEST - FGV Design QA")).toBe("TF");
    expect(workspaceInitials("Acme")).toBe("AC");
    expect(workspaceRoleLabel("client_admin")).toBe("Client admin");
    expect(workspaceRoleLabel("client_viewer")).toBe("Viewer");
  });
  it("counts come from rows the app already loaded; null while loading", () => {
    expect(waitingOnYouTotal(undefined)).toBeNull();
    expect(waitingOnYouTotal([{ kpis: { waiting_on_you: 3 } }, { kpis: { waiting_on_you: 3 } }, { kpis: null }])).toBe(6);
    expect(unreadMessagesTotal([{ unread: 2 }, { unread: 0 }, { unread: -1 }])).toBe(2);
  });
  it("the app frame names the static client menu; only counts shimmer", () => {
    const rows = appFrameNavRows("/client/positions");
    expect(rows?.filter((r) => r.label).map((r) => r.label)).toEqual(["Overview", "Roles", "Candidates", "Messages"]);
    expect(rows?.filter((r) => r.count).length).toBe(2);
    expect(appFrameNavRows("/admin")).toBeNull();
  });
  it("the shell takes the rework only when a layout passes it", () => {
    const shell = readFileSync("src/components/workspace/workspace-shell.tsx", "utf8");
    expect(shell).toContain("logoOnly={!!sidebar}");
    expect(shell).toContain("pill={!!sidebar}");
    const layout = readFileSync("src/routes/_authenticated/client.tsx", "utf8");
    expect(layout).toMatch(/sidebar=\{\s*experienceV2\s*\?/);
  });
});

describe("one band vocabulary (#14)", () => {
  it("the board says Exceptional, like the list and the profile", () => {
    expect(compactBandHeadline("Exceptional")).toBe("Exceptional");
  });
});
