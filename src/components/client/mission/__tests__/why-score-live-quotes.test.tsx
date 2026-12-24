/**
 * Wave 5 live QA · "Why this score" quoted passages that did not support the
 * requirement next to them (Northwind demo, "Senior Full-Stack Engineer").
 *
 * Root cause: the engine stores ~160-character keyword windows per
 * requirement. After trimming, the visible text often no longer holds the
 * keyword (row-level security quoted "…shipping 40 migrations without a
 * rollback."), starts mid-sentence ("2023 - our QA engineer owns those
 * suites. - Beacon…") or carries the CV's job header ("Engineer - Marfim
 * Software, Lisbon Mar 2018 - May 2024 - Led…"). The read kept such windows
 * whenever the run had marked the requirement met, and the card quoted the
 * first one. Contradicted requirements showed no passage at all because
 * engine rows carry their contradicting passage as ordinary evidence.
 *
 * Fixtures are the production rows with names removed.
 */
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/components/client/share-shortlist-dialog", () => ({ ShareShortlistDialog: () => null }));

import { buildRequirementRows } from "@/lib/client-fit-presentation";
import {
  mustHaveEvidence,
  NO_PASSAGE_NOTE,
  type MustHaveEvidence,
} from "@/components/client/mission/evidence-card-model";
import { EvidenceLine } from "@/components/client/mission/evidence-card";
import { passageSentences, pickQuote } from "@/components/client/mission/evidence-quote-pick";
import {
  ROLE,
  CANDIDATE_A,
  CANDIDATE_B,
  CANDIDATE_C,
  CANDIDATE_D,
  engineEvidenceItems,
} from "./fixtures/why-score-live";

function card(cov: typeof CANDIDATE_A): Record<string, MustHaveEvidence> {
  const rows = buildRequirementRows(ROLE, cov, engineEvidenceItems(cov));
  const items = mustHaveEvidence({ requirement_rows: rows, evidence_card: null });
  const out: Record<string, MustHaveEvidence> = {};
  for (const m of items) out[m.requirement.split(" ").slice(0, 2).join(" ")] = m;
  return out;
}

/** Every quote must be the record's own words: each piece between "…" sits in a stored passage. */
function assertVerbatim(cov: typeof CANDIDATE_A, quote: string) {
  const stored = cov.requirement_assessment
    .flatMap((r) => r.evidence.map((e) => e.snippet.replace(/…/g, " ")))
    .join(" \u0000 ");
  const words = quote.replace(/…/g, " ").trim();
  // Joined windows share at least three words, so check each 4-word run.
  const toks = words.split(/\s+/);
  for (let i = 0; i + 4 <= toks.length; i++) {
    expect(stored, `"${toks.slice(i, i + 4).join(" ")}" is not in the record`).toContain(toks.slice(i, i + 4).join(" "));
  }
}

describe("candidate A (score 98): each must-have quotes its own sentence", () => {
  const c = card(CANDIDATE_A);
  it("row-level security quotes the row-level security sentence, not the migrations one", () => {
    expect(c["Practical experience"].state).toBe("met");
    expect(c["Practical experience"].quote).toBe(
      "Practical experience of the row-level security model that keeps 620 multi-tenant workspaces in strict isolation.",
    );
  });
  it("automated tests quotes the tests passage, not 'most senior engineer in the room'", () => {
    expect(c["Comfortable writing"].quote).toBe("…Vitest and end-to-end in Playwright, green on every merge.");
    expect(c["Comfortable writing"].quote).not.toMatch(/senior engineer in the room/);
  });
  it("job header and section heading are stripped, never reworded", () => {
    expect(c["Strong SQL"].quote).toBe(
      "Wrote the SQL and relational data modelling for tenant billing in Postgres, shipping 40 migrations…",
    );
    expect(c["5+ years"].quote).toBe("Nine years building production React and TypeScript applications for paying customers.");
    expect(c["Fluent written"].quote).toBe("English - fluent, written and spoken (C1/C2); working language since 2016.");
  });
  it("quotes are verbatim", () => {
    for (const m of Object.values(c)) if (m.quote) assertVerbatim(CANDIDATE_A, m.quote);
  });
});

describe("candidate B (score 48)", () => {
  const c = card(CANDIDATE_B);
  it("5+ years React/TS no longer quotes 'a page behaves on a slow phone'", () => {
    expect(c["5+ years"].state).toBe("partial");
    expect(c["5+ years"].quote).toBeNull();
    expect(c["5+ years"].note).toBe(NO_PASSAGE_NOTE);
  });
  it("'The CV says otherwise' shows the passage that says so, tied to that requirement", () => {
    expect(c["Strong SQL"].state).toBe("differs");
    expect(c["Strong SQL"].quote).toBe(
      "No hands-on relational data modelling or SQL migrations of my own yet, that work sits with a senior colleague.",
    );
    expect(c["Practical experience"].state).toBe("differs");
    expect(c["Practical experience"].quote).toBe(
      "No hands-on row-level security or multi-tenant isolation model work so far; every client site is separate.",
    );
  });
  it("a skills list is never a quote", () => {
    expect(c["Experience owning"].quote ?? "").not.toMatch(/Core skills/i);
  });
  it("quotes are verbatim", () => {
    for (const m of Object.values(c)) if (m.quote) assertVerbatim(CANDIDATE_B, m.quote);
  });
});

describe("candidate C", () => {
  const c = card(CANDIDATE_C);
  it("row-level security starts at its sentence, not at '2023 - our QA engineer…'", () => {
    expect(c["Practical experience"].quote).toBe(
      "Beacon Analytics is multi-tenant SaaS for 140 client accounts with per-tenant data isolation.",
    );
  });
  it("no CV job/date header lines", () => {
    expect(c["Strong SQL"].quote).toBe(
      "Led the SQL and relational data modelling of the metrics warehouse in Postgres, with 50 migrations delivered on schedule.",
    );
    for (const m of Object.values(c)) {
      expect(m.quote ?? "").not.toMatch(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* 20\d\d - /);
      expect(m.quote ?? "").not.toMatch(/^\W*(?:SUMMARY|CORE SKILLS|NGUAGES)/);
    }
  });
  it("the contradicted tests requirement quotes the passage that contradicts it", () => {
    expect(c["Comfortable writing"].state).toBe("differs");
    expect(c["Comfortable writing"].quote).toBe(
      "No hands-on automated tests, unit or end-to-end, since 2023 - our QA engineer owns those suites.",
    );
  });
  it("quotes are verbatim", () => {
    for (const m of Object.values(c)) if (m.quote) assertVerbatim(CANDIDATE_C, m.quote);
  });
});

describe("candidate D", () => {
  const c = card(CANDIDATE_D);
  it("English: the record holds no English passage, so the line says so instead of staying blank", () => {
    expect(c["Fluent written"].state).toBe("met");
    expect(c["Fluent written"].quote).toBeNull();
    expect(c["Fluent written"].note).toBe(NO_PASSAGE_NOTE);
  });
  it("first words are kept ('I write the SQL…', not '…the SQL…')", () => {
    expect(c["Strong SQL"].quote).toMatch(/^I write the SQL and the relational data modelling myself/);
    expect(c["Comfortable writing"].quote).toMatch(/^I maintain the automated tests/);
  });
  it("windows from different parts of the CV are never joined into one sentence", () => {
    // "…through to the" also appears in an unrelated sentence 800 characters on.
    expect(c["Experience owning"].quote).toBe("I own features end to end, from Postgres schema design and migrations through to…");
  });
  it("quotes are verbatim", () => {
    for (const m of Object.values(c)) if (m.quote) assertVerbatim(CANDIDATE_D, m.quote);
  });
});

describe("passage sentences", () => {
  it("strips headings and job headers, marks cuts", () => {
    expect(
      passageSentences(
        "TORY Lead Full-Stack Engineer - Pluma HR, Lisbon Mar 2022 - Present - Wrote the SQL for billing in Postgres, shipping 40…",
      ),
    ).toEqual([{ text: "Wrote the SQL for billing in Postgres, shipping 40", startClean: true, endClean: false }]);
    expect(passageSentences("NGUAGES - Portuguese - native. - English - fluent (C1/C2).")).toEqual([
      { text: "Portuguese - native.", startClean: true, endClean: true },
      { text: "English - fluent (C1/C2).", startClean: true, endClean: true },
    ]);
    expect(passageSentences("Analytics is multi-tenant SaaS for 140 accounts.")[0].startClean).toBe(false);
    expect(passageSentences("2023 - our QA engineer owns those suites. - Beacon is SaaS.")[0].startClean).toBe(false);
  });
});

describe("the picker", () => {
  const src = () => "CV";
  it("prefers a passage tied to the requirement, and joins overlapping windows of the same stretch", () => {
    const q = pickQuote({
      label: "Strong SQL and Postgres migrations",
      own: [{ label: "", snippet: "Wrote the SQL for billing in Postgres, shipping 40 migrations…", source: "cv", location: "cv:100-160", fit: "direct" }],
      others: [{ label: "", snippet: "…in Postgres, shipping 40 migrations without a rollback.", source: "cv", location: "cv:140-200", fit: "direct" }],
      mode: "support",
      sourceOf: src,
    });
    expect(q?.quote).toBe("Wrote the SQL for billing in Postgres, shipping 40 migrations without a rollback.");
  });
  it("never quotes a 'no hands-on' sentence as support", () => {
    const q = pickQuote({
      label: "Row-level security",
      own: [],
      others: [{ label: "", snippet: "No hands-on row-level security work so far; every client site is separate.", source: "cv", fit: "direct" }],
      mode: "support",
      sourceOf: src,
    });
    expect(q).toBeNull();
  });
  it("keeps the scoring's own non-window quote when no keyword links it (F19)", () => {
    const q = pickQuote({
      label: "Ability to troubleshoot and solve technical problems independently",
      own: [{ label: "", snippet: "Diagnosed and resolved critical issues involving Google OAuth, Auth.js, and account persistence.", source: "cv", fit: "unrelated" }],
      mode: "support",
      sourceOf: src,
    });
    expect(q?.quote).toMatch(/^Diagnosed and resolved/);
  });
  it("drops a stored keyword window whose visible text lost the keyword", () => {
    const q = pickQuote({
      label: "Practical experience with row-level security",
      own: [{ label: "", snippet: "…billing in Postgres, shipping 40 migrations without a rollback.", source: "cv", fit: "unrelated", windowed: true }],
      mode: "support",
      sourceOf: src,
    });
    expect(q).toBeNull();
  });
});

describe("markup", () => {
  it("a verdict with no quotable passage says so in plain words", () => {
    const html = renderToStaticMarkup(
      <EvidenceLine
        item={{ id: "x", requirement: "Fluent English", state: "met", quote: null, source: null, recruiterVerified: false, note: NO_PASSAGE_NOTE }}
      />,
    );
    expect(html).toContain(NO_PASSAGE_NOTE);
    expect(html).not.toContain("mc-why__quote");
  });
});
