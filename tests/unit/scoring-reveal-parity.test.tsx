import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<object>()),
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => <a href={String(to)}>{children}</a>,
  useNavigate: () => () => {},
  useRouter: () => ({ invalidate: () => {} }),
  useSearch: () => ({}),
  useParams: () => ({}),
}));
vi.mock("@tanstack/react-start", async (orig) => ({ ...(await orig<object>()), useServerFn: () => async () => ({}) }));
import { ScoringReveal } from "@/components/client/mission/scoring-reveal";
import { RequirementRowView } from "@/components/client/candidate-detail/evidence";

const row = (label: string, importance: string, status: string, snippet?: string) => ({
  id: "r" + label, label, importance, status, explanation: null, interpretation: null, contradictions: [], context: [],
  evidence: snippet ? [{ label: "CV", source: "CV", snippet }] : [],
});
const cand = {
  match_id: "m1", stage: "shortlisted", score: 96, fit_label: "strong_fit", unicorn: true, published: true,
  delivered_at: "2026-12-16T10:20:00Z",
  position: { id: "p1", title: "Senior IP Attorney" },
  candidate: { display_name: "Maria Okafor" },
  requirement_rows: [row("USPTO registration", "must_have", "met", "Registered since 2014."), row("Budget", "preferred", "not_evidenced")],
  dealbreakers: [], dealbreaker_warnings: [],
  source_trace: null, review_timeline: null,
} as never;

const render = (staticView: boolean) =>
  renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <ScoringReveal candidate={cand} orgId="o1" position={1} total={1} rank={1} staticView={staticView} onNext={null} />
    </QueryClientProvider>,
  );

describe("Screen 7 · reveal shows the detail page's own evidence rows", () => {
  it("each requirement renders exactly as RequirementRowView renders it", () => {
    const html = render(true);
    for (const r of (cand as { requirement_rows: never[] }).requirement_rows) {
      expect(html).toContain(renderToStaticMarkup(<RequirementRowView row={r} />));
    }
    expect(html).toMatch(/<ul class="mc-reveal-rows[^"]*"[^>]*>\s*<li/);
  });
  it("static view is the finished view, with rank, unicorn and no steps invented", () => {
    const html = render(true);
    expect(html).toContain("Added to your shortlist at #1.");
    expect(html).toContain("A new strong fit for your role.");
    expect(html).toContain("🦄");
    expect(html).not.toContain("Candidate received");
  });
});
