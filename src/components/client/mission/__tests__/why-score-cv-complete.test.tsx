/**
 * Wave 5 live re-test · "Why this score" (Northwind demo, "Senior Full-Stack
 * Engineer"):
 *  1. A partly-met "owning features end to end" quoted a mentoring sentence
 *     ("Paired weekly with an intern…; she shipped two pages on her own by
 *     the end.") on the words "shipped", "own" and "end". It now needs the
 *     requirement's own concept, so the honest "No single passage…" shows.
 *  2. Cut quotes ("…shipping 40 migrations…", "…Vitest and end-to-end…",
 *     "…through to…", "…and I…") are completed on the server from the
 *     candidate's parsed CV text, matched exactly, never reworded.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/client/share-shortlist-dialog", () => ({ ShareShortlistDialog: () => null }));

import { buildRequirementRows } from "@/lib/client-fit-presentation";
import { completeFromCv } from "@/lib/evidence/cv-sentence-complete";
import { mustHaveEvidence, NO_PASSAGE_NOTE, type MustHaveEvidence } from "@/components/client/mission/evidence-card-model";
import { ROLE, CANDIDATE_A, CANDIDATE_B, CANDIDATE_D, CV_A, CV_B, CV_D, engineEvidenceItems } from "./fixtures/why-score-live";

function card(cov: typeof CANDIDATE_A, cv: string | null): Record<string, MustHaveEvidence> {
  const rows = buildRequirementRows(ROLE, cov, engineEvidenceItems(cov, cv));
  const out: Record<string, MustHaveEvidence> = {};
  for (const m of mustHaveEvidence({ requirement_rows: rows, evidence_card: null })) {
    out[m.requirement.split(" ").slice(0, 2).join(" ")] = m;
  }
  return out;
}

describe("1 · partly met needs the requirement's concept, not shared everyday words", () => {
  for (const cv of [null, CV_B]) {
    it(`Joana: 'owning features end to end' shows no passage (${cv ? "with" : "without"} CV text)`, () => {
      const c = card(CANDIDATE_B, cv);
      expect(c["Experience owning"].state).toBe("partial");
      expect(c["Experience owning"].quote).toBeNull();
      expect(c["Experience owning"].note).toBe(NO_PASSAGE_NOTE);
    });
  }
  it("a real ownership sentence still qualifies", () => {
    expect(card(CANDIDATE_A, null)["Experience owning"].quote).toBe(
      "Owned pricing and payroll features end to end, from schema design to shipped UI reviewed by finance.",
    );
  });
});

describe("2 · cut quotes are completed from the CV, word for word", () => {
  const a = card(CANDIDATE_A, CV_A);
  const d = card(CANDIDATE_D, CV_D);
  it("Helena · SQL", () => {
    expect(a["Strong SQL"].quote).toBe(
      "Wrote the SQL and relational data modelling for tenant billing in Postgres, shipping 40 migrations without a rollback.",
    );
  });
  it("Helena · tests", () => {
    expect(a["Comfortable writing"].quote).toBe(
      "Maintain 1,900 automated tests, unit in Vitest and end-to-end in Playwright, green on every merge.",
    );
  });
  it("Helena · row-level security still quotes its own sentence, not the completed SQL one", () => {
    expect(a["Practical experience"].quote).toBe(
      "Practical experience of the row-level security model that keeps 620 multi-tenant workspaces in strict isolation.",
    );
  });
  it("Joao · end to end", () => {
    expect(d["Experience owning"].quote).toBe(
      "I own features end to end, from Postgres schema design and migrations through to the shipped UI a finance team signs off on.",
    );
  });
  it("Joao · tests", () => {
    expect(d["Comfortable writing"].quote).toBe(
      "I maintain the automated tests that protect that work - unit and end-to-end - and I have shipped language-model features to production as a working part of the product.",
    );
  });
  it("every completed quote is a piece of the CV", () => {
    // The excerpts stop before LANGUAGES, and Joao's run scored an older CV
    // summary ("eleven years"), so only the passages inside the excerpt count.
    const keys = ["Strong SQL", "Experience owning", "Practical experience", "Comfortable writing"];
    for (const [c, cv] of [[a, CV_A], [d, CV_D]] as const) {
      for (const m of keys.map((k) => c[k])) {
        if (!m.quote) continue;
        for (const piece of m.quote.split("…").map((p) => p.trim()).filter(Boolean)) expect(cv).toContain(piece);
      }
    }
  });
  it("without the CV text the cut quotes stay marked as cut", () => {
    expect(card(CANDIDATE_A, null)["Strong SQL"].quote).toMatch(/shipping 40 migrations…$/);
  });
});

describe("completeFromCv", () => {
  const cv = "Ana Example · ana@example.com · +351 912 000 000 SUMMARY Led the billing rewrite. I own the test suites for payroll, unit and end-to-end, green on every merge. EDUCATION BSc";
  it("extends both ends to the CV's sentence", () => {
    expect(completeFromCv("…suites for payroll, unit and end-to-end…", "cv:90-140", cv)).toBe(
      "I own the test suites for payroll, unit and end-to-end, green on every merge.",
    );
  });
  it("leaves a window the CV does not hold exactly unchanged", () => {
    expect(completeFromCv("…suites for payroll, unit and e2e…", null, cv)).toBe("…suites for payroll, unit and e2e…");
    expect(completeFromCv("…shipping 40…", null, null)).toBe("…shipping 40…");
  });
  it("never reaches back past a heading into the contact header", () => {
    const out = completeFromCv("SUMMARY Led the billing rewrite. I own", null, cv);
    expect(out).not.toMatch(/@|\+351/);
    expect(out).toBe("SUMMARY Led the billing rewrite. I own the test suites for payroll, unit and end-to-end, green on every merge.");
  });
  it("does not run on into the next section", () => {
    const cv2 = "SUMMARY Built the ledger for 40 clients EDUCATION BSc Lisbon";
    expect(completeFromCv("Built the ledger for 40…", null, cv2)).toBe("Built the ledger for 40…");
  });
});
