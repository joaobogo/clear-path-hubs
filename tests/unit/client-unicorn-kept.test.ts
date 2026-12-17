import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UnicornMarker } from "@/components/unicorn-marker";
import { isUnicornMatch, UNICORN_SCORE } from "@/lib/scoring/bands";
import { isUnicornScore } from "@/lib/scoring/score-counts";

/**
 * John, 17 Dec 2026: "keep the unicorn emojis for candidates 95 or more".
 * The new client experience restyles pages; it must never drop the 🦄.
 */

/** Every client surface that shows a candidate's name today and its 🦄. */
const CLIENT_UNICORN_SURFACES = [
  "src/components/client/candidate-card.tsx",
  "src/components/client/candidates/compact-list.tsx",
  "src/components/client/candidate-detail/shared.tsx",
  "src/components/client/candidate-comparison.tsx",
  "src/components/client/position-detail/pipeline-board.tsx",
  "src/components/client/talent-memory/memory-list.tsx",
  "src/components/client/talent-memory/memory-sheet.tsx",
];

const NEW_EXPERIENCE_DIR = "src/components/client/mission";

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === "__tests__" ? [] : filesUnder(p);
    return /\.tsx$/.test(name) ? [p] : [];
  });
}

describe("the 🦄 stays for candidates scoring 95 or more", () => {
  it("the line is 95, inclusive", () => {
    expect(UNICORN_SCORE).toBe(95);
    expect(isUnicornScore(95)).toBe(true);
    expect(isUnicornScore(100)).toBe(true);
    expect(isUnicornScore(94.9)).toBe(false);
    expect(isUnicornScore(null)).toBe(false);
    expect(isUnicornMatch({ score: 95, hired: false })).toBe(true);
    expect(isUnicornMatch({ score: 94, hired: false })).toBe(false);
  });

  it("the marker draws the emoji with a label at 95, and nothing below", () => {
    const at95 = renderToStaticMarkup(createElement(UnicornMarker, { score: 95 }));
    expect(at95).toContain("🦄");
    expect(at95).toContain('aria-label="Unicorn candidate"');
    expect(renderToStaticMarkup(createElement(UnicornMarker, { unicorn: true }))).toContain("🦄");
    expect(renderToStaticMarkup(createElement(UnicornMarker, { score: 94 }))).toBe("");
  });

  it.each(CLIENT_UNICORN_SURFACES)("%s still renders the marker", (file) => {
    expect(readFileSync(file, "utf8")).toMatch(/<UnicornMarker\b/);
  });

  it("any new-experience screen that names a candidate renders the marker too", () => {
    const offenders = filesUnder(NEW_EXPERIENCE_DIR).filter((f) => {
      const src = readFileSync(f, "utf8");
      const namesCandidate = /\b(full_name|candidate_name|candidateName|display_name)\b/.test(src);
      return namesCandidate && !/<UnicornMarker\b/.test(src);
    });
    expect(offenders).toEqual([]);
  });
});
