import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { EditorStatusBadge, editorStatusLabel } from "@/components/client/mission/editor-status-badge";
import { ReadinessChecklist, readinessHeading } from "@/components/client/mission/readiness-checklist";
import type { QualityGap } from "@/lib/requisition-schema";

describe("editor status badge (test report 18 Dec, item 4)", () => {
  it("a draft says what to do next", () => {
    expect(editorStatusLabel("draft")).toBe("Draft · check and deploy");
    const html = renderToStaticMarkup(createElement(EditorStatusBadge, { status: "draft" }));
    expect(html).toContain("Draft · check and deploy");
    expect(html).toContain("mc-pill");
  });
  it("other statuses read their client label", () => {
    expect(editorStatusLabel("submitted")).toBe("Under review");
    expect(editorStatusLabel("archived")).toBe("Archived");
  });
});

describe("readiness checklist replaces the pink panel", () => {
  const gap: QualityGap = {
    id: "screening_mapping",
    severity: "blocking",
    label: "1 screening question is not linked to a must-have",
    why: "Each question needs the must-have it tests.",
    step: 2,
  };
  it("one line per missing item, each with Fix, no uppercase panel", () => {
    const html = renderToStaticMarkup(
      createElement(ReadinessChecklist, { blocking: [gap], summary: "", onFix: () => {} }),
    );
    expect(html).toContain("1 thing to add before you deploy");
    expect(html).toContain(">Fix</button>");
    expect(html).not.toMatch(/Required to submit/i);
    expect(html).not.toMatch(/destructive|amber|pink/);
  });
  it("nothing missing is one quiet line", () => {
    const html = renderToStaticMarkup(
      createElement(ReadinessChecklist, { blocking: [], summary: "Ready to submit." }),
    );
    expect(html).toContain("Ready to deploy.");
    expect(html).not.toContain("<ul");
    expect(readinessHeading(2, { live: true })).toBe("2 things to add to keep sourcing");
  });
});
