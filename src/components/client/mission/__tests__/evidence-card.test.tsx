import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/components/client/share-shortlist-dialog", () => ({ ShareShortlistDialog: () => null }));

import {
  mustHaveEvidence,
  mustHaveTally,
  plainSource,
  shareWhySummary,
  visibleEvidence,
} from "@/components/client/mission/evidence-card-model";
import { EvidenceCard } from "@/components/client/mission/evidence-card";

const row = (over: Record<string, unknown>) => ({
  id: String(over.id),
  label: String(over.label),
  importance: "must_have",
  status: "not_evidenced",
  evidence: [],
  explanation: null,
  interpretation: null,
  contradictions: [],
  context: [],
  ...over,
});

const TS = "Led the migration of a payments platform to TypeScript and React across four product teams.";
const LEAD = "Mentored three junior engineers through their first production releases at the company.";
const SCREEN = "Ran weekly incident reviews for two years and wrote the on-call handbook for the whole team.";

const rows = [
  row({ id: "r0", label: "Kubernetes" }), // nothing at all
  row({ id: "r1", label: "Team leadership", status: "partial", evidence: [{ label: "", snippet: LEAD, source: "cv:10-90" }] }),
  row({ id: "r2", label: "TypeScript", status: "met", evidence: [{ label: "", snippet: TS, source: "cv:134-299" }] }),
  row({ id: "r3", label: "Incident response", status: "met", evidence: [{ label: "", snippet: SCREEN, source: "screening_answer" }] }),
  row({ id: "r4", label: "Fintech", status: "met", recruiter_verified: true }), // recruiter call, no quote
  row({ id: "r5", label: "Go", importance: "preferred", status: "met", evidence: [{ label: "", snippet: TS, source: null }] }),
  row({ id: "r6", label: "Portuguese", status: "not_applicable" }),
] as never;

describe("wave 5 · evidence card grouping and order", () => {
  it("must-haves only, strongest first, ties in the role's order", () => {
    const items = mustHaveEvidence({ requirement_rows: rows, evidence_card: null });
    expect(items.map((m) => m.requirement)).toEqual([
      "TypeScript",
      "Incident response",
      "Fintech",
      "Team leadership",
      "Kubernetes",
    ]);
    expect(items.map((m) => m.state)).toEqual(["met", "met", "met", "partial", "not_shown"]);
  });

  it("quotes are the exact passages, never invented; missing ones say so", () => {
    const items = mustHaveEvidence({ requirement_rows: rows, evidence_card: null });
    const by = Object.fromEntries(items.map((m) => [m.requirement, m]));
    expect(by.TypeScript.quote).toBe(TS);
    expect(by.TypeScript.source).toBe("CV");
    expect(by.Fintech.quote).toBeNull();
    expect(by.Fintech.recruiterVerified).toBe(true);
    expect(by.Kubernetes.quote).toBeNull();
    expect(by.Kubernetes.source).toBeNull();
  });

  it("a verified evidence-card bullet wins over the row's passage", () => {
    const items = mustHaveEvidence({
      requirement_rows: rows,
      evidence_card: {
        bullets: [{ id: "b1", requirement: "typescript", claim: SCREEN, where: "CV · page 2" }],
        summaryInProgress: true,
        verifiedCount: 1,
      },
    });
    expect(items[0]).toMatchObject({ requirement: "TypeScript", quote: SCREEN, source: "CV" });
  });

  it("an echo of the requirement is not evidence", () => {
    const items = mustHaveEvidence({
      requirement_rows: [row({ id: "e", label: "Strong communication skills in English", status: "met", evidence: [{ label: "", snippet: "Strong communication skills in English", source: null }] })] as never,
    });
    expect(items[0].state).toBe("not_shown");
    expect(items[0].quote).toBeNull();
  });

  it("falls back to preferred requirements when the role lists no must-haves", () => {
    const items = mustHaveEvidence({
      requirement_rows: [row({ id: "p", label: "Go", importance: "preferred", status: "met", evidence: [{ label: "", snippet: TS, source: null }] })] as never,
    });
    expect(items.map((m) => m.requirement)).toEqual(["Go"]);
  });

  it("contradicted reads as 'the CV says otherwise', below partly met", () => {
    const items = mustHaveEvidence({
      requirement_rows: [
        row({ id: "c", label: "Remote", status: "contradicted", contradictions: [{ label: "", snippet: LEAD, source: "cv:1-2" }] }),
        row({ id: "n", label: "SQL" }),
        row({ id: "p", label: "Leadership", status: "partial", evidence: [{ label: "", snippet: LEAD, source: null }] }),
      ] as never,
    });
    expect(items.map((m) => m.state)).toEqual(["partial", "differs", "not_shown"]);
  });

  it("tally, collapse to four and plain source words", () => {
    const items = mustHaveEvidence({ requirement_rows: rows });
    expect(mustHaveTally(items)).toBe("3 of 5 must-haves met, 1 partly");
    expect(mustHaveTally([])).toBeNull();
    expect(visibleEvidence(items, false)).toMatchObject({ hidden: 1 });
    expect(visibleEvidence(items, false).shown).toHaveLength(4);
    expect(visibleEvidence(items, true)).toMatchObject({ hidden: 0 });
    expect(visibleEvidence(items.slice(0, 3), false).hidden).toBe(0);
    expect(plainSource("cv:1-20")).toBe("CV");
    expect(plainSource(null)).toBeNull();
  });
});

describe("wave 5 · Share why summary", () => {
  const items = mustHaveEvidence({ requirement_rows: rows });
  it("name, score and band, top quotes, gaps and the profile link", () => {
    const text = shareWhySummary({
      name: "Ana Sofia Pinto",
      role: "Senior Full-Stack Engineer",
      score: 96.4,
      band: "Exceptional",
      assessed: true,
      unicorn: true,
      items,
      profileUrl: "https://app.example.com/client/candidates/m1",
    });
    expect(text).toBe(
      [
        "Ana Sofia Pinto for Senior Full-Stack Engineer",
        "Fit score 96 out of 100 · Exceptional 🦄",
        "3 of 5 must-haves met, 1 partly",
        "",
        "Why:",
        `- TypeScript: “${TS}” (CV)`,
        `- Incident response: “${SCREEN}” (Screening answer)`,
        `- Team leadership (partly): “${LEAD}” (CV)`,
        "- Fintech: confirmed by our recruiter",
        "",
        "Not shown in the CV: Kubernetes",
        "",
        "Full profile (for workspace members): https://app.example.com/client/candidates/m1",
      ].join("\n"),
    );
  });
  it("lists a must-have the CV contradicts (wave 5 QA: it was left out of the shared summary)", () => {
    const withDiffers = mustHaveEvidence({
      requirement_rows: [
        ...(rows as unknown as Array<Record<string, unknown>>),
        row({ id: "r7", label: "Safety-critical systems", status: "contradicted", contradictions: [{ label: "", snippet: SCREEN, source: "cv:1-90" }] }),
      ] as never,
    });
    const text = shareWhySummary({ name: "D", role: null, score: 72, band: "Consider", assessed: true, unicorn: false, items: withDiffers, profileUrl: null });
    expect(text).toContain("\n\nThe CV says otherwise: Safety-critical systems\n\nNot shown in the CV: Kubernetes");
  });
  it("no unicorn under 95, no evidence claims before the assessment is approved", () => {
    const low = shareWhySummary({ name: "B", role: null, score: 80, band: "Strong", assessed: true, unicorn: false, items: [], profileUrl: null });
    expect(low).toBe("B\nFit score 80 out of 100 · Strong");
    const pending = shareWhySummary({ name: "C", role: "QA", score: null, band: null, assessed: false, unicorn: false, items, profileUrl: null });
    expect(pending).toBe("C for QA\nAssessment still in review.");
  });
});

describe("wave 5 · evidence card markup", () => {
  const candidate = (over: Record<string, unknown> = {}) =>
    ({
      match_id: "m1",
      score: 91,
      unicorn: false,
      position: { id: "p1", title: "Engineer" },
      candidate: { display_name: "Ana Sofia Pinto" },
      fit: { assessed: true, headline: "Strong", accent: "emerald" },
      requirement_rows: rows,
      evidence_card: null,
      ...over,
    }) as never;

  it("top four with Show all N, dots not panels, quotes with a left rule", () => {
    const html = renderToStaticMarkup(<EvidenceCard candidate={candidate()} orgId="o1" canCreateLink />);
    expect(html).toContain("Why this score");
    expect(html).toContain("Show all 5");
    expect(html).not.toContain("Kubernetes"); // fifth, folded
    expect((html.match(/class="mc-why__item"/g) ?? []).length).toBe(4);
    expect(html).toContain('class="mc-why__dot" data-tone="green"');
    expect(html).toContain('class="mc-why__quote"');
    expect(html).toContain("Confirmed by our recruiter");
    expect(html).toContain("Share why");
    expect(html).toContain("Share link");
    expect(html).not.toMatch(/radar-orb|mc-orb/);
  });
  it("viewers get Share why only; nothing before the assessment is approved", () => {
    const html = renderToStaticMarkup(<EvidenceCard candidate={candidate()} orgId="o1" canCreateLink={false} />);
    expect(html).toContain("Share why");
    expect(html).not.toContain("Share link");
    expect(renderToStaticMarkup(<EvidenceCard candidate={candidate({ fit: { assessed: false } })} />)).toBe("");
    expect(renderToStaticMarkup(<EvidenceCard candidate={candidate({ requirement_rows: [] })} />)).toBe("");
  });
  it("a must-have with no evidence says so", () => {
    const html = renderToStaticMarkup(
      <EvidenceCard candidate={candidate({ requirement_rows: [row({ id: "k", label: "Kubernetes" })] })} />,
    );
    expect(html).toContain("Not shown in the CV");
    expect(html).toContain('data-tone="neutral"');
    expect(html).not.toContain("🦄");
    expect(renderToStaticMarkup(<EvidenceCard candidate={candidate({ unicorn: true, score: 96 })} />)).toContain("🦄");
  });
  it("the route puts the card under the hero, behind the switch, and the hero drops its quotes there", () => {
    const src = readFileSync("src/routes/_authenticated/client.candidates.$id.tsx", "utf8");
    const hero = src.indexOf("<MissionScoreHero");
    expect(src.indexOf("<EvidenceCard", hero)).toBeGreaterThan(hero);
    expect(src).toMatch(/evidenceBelow=\{hasEvidenceCard\}/);
    expect(src).toMatch(/const hasEvidenceCard = experienceV2 &&/);
  });
});
