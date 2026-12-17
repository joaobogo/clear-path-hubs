import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(p, "utf8");

describe("Phase 4 · switch gating on list, board and reveal", () => {
  const list = read("src/routes/_authenticated/client.candidates.index.tsx");
  it("list page: strip, title, tray and keys only with the switch on", () => {
    expect(list).toMatch(/experienceV2\s*\?\s*<ListeningStrip|\{experienceV2 &&[^}]*<ListeningStrip/s);
    expect(list).toMatch(/if \(!experienceV2\) return;\s*const onKey/);
    expect(list).toMatch(/experienceV2[\s\S]{0,200}<MissionCompareTray/);
  });
  it("board: intro video chip only with the switch on", () => {
    const board = read("src/components/client/position-detail/pipeline-board.tsx");
    expect(board).toMatch(/experienceV2 && [\w.]*has_intro_video/);
  });
  it("reveal route sends switch-off users back to the list", () => {
    const route = read("src/routes/_authenticated/client.candidates.reveal.tsx");
    expect(route).toMatch(/<Navigate[^>]*to="\/client\/candidates"/);
  });
});
