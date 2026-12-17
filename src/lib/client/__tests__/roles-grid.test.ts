import { describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-router", () => ({ Link: () => null }));
import { rowToCardRole } from "@/components/client/mission/roles-grid";
import { roleCardModel } from "@/lib/client/mission-role-card";

const row = {
  id: "p1",
  title: "Senior Full-Stack Engineer",
  status: "active",
  location: "Lisbon",
  work_model: "remote",
  employment_type: "full_time",
  seniority: "Senior",
  updated_at: null,
  kpis: { delivered: 15, top: 6, shortlisted: 5, interviewing: 3, offers: 2, hires: 1, active_positions: 1, waiting_on_you: 6 },
  best_score: 99,
  pipeline_line: null,
  progress: {
    steps: [{}, {}, {}, {}, {}],
    currentIndex: 4,
    currentLabel: "Offer",
    currentEnteredAt: null,
    inactive: false,
    daysInCurrentStage: null,
    caption: "Offer since 14 Aug",
  },
  client_status: { key: "active", label: "Active" },
  next_milestone: null,
  action_required: null,
} as never;

describe("Roles list cards (switch on)", () => {
  it("reads the row's own figures through the Overview's role card model", () => {
    const m = roleCardModel(rowToCardRole(row), null, { score: 99 });
    expect(m.positionId).toBe("p1");
    expect(m.pill).toEqual({ tone: "green", text: "6 waiting on you" });
    expect(m.stage).toMatchObject({ index: 4, count: 5, inactive: false });
    expect(m.big?.value).toBe(6);
    expect(m.topFit).toEqual({ score: 99, unicorn: true });
    expect(m.sentence).toBe("Offer since 14 Aug.");
  });
  it("a role with no tracker shows no stage bar, and its status as the pill", () => {
    const m = roleCardModel(
      rowToCardRole({ ...(row as object), progress: null, kpis: { ...(row as { kpis: object }).kpis, waiting_on_you: 0 } } as never),
    );
    expect(m.stage).toBeNull();
    expect(m.pill).toEqual({ tone: "neutral", text: "Active" });
    expect(m.button.label).toBe("Open role");
  });
});
