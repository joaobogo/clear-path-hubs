/**
 * RunFlow says only what config says, and its first paint is the final frame.
 *
 * - No dollar figure, clock time ("Day 5", "09:00") or channel name is typed
 *   in the RunFlow or /savings component folders: they come from config and
 *   the representative fixtures, so a change there cannot leave a stale copy.
 * - Stage names B to E are offer.steps, in order.
 * - The timeline fits its clock and every stage has a card cue.
 * - The server render shows every stage, every signed row (full) and no
 *   transport controls: nothing is hidden before the player arms it.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { formatHits, grepSource } from "@tests/helpers/scan-source";
import { CHANNELS_NAMED_IN_PUBLIC } from "@/config/channel-agents";
import { offer } from "@/config/offer";
import { RunFlow } from "@/components/marketing/run-flow/RunFlow";
import {
  RUN_FLOW_STAGES,
  SIGNED_ROWS,
} from "@/components/marketing/run-flow/run-flow-stages";
import {
  RUN_FLOW_CUES,
  RUN_FLOW_DURATION_MS,
  STAGE_ORDER,
  STAGE_WINDOWS,
  stageAt,
} from "@/components/marketing/run-flow/run-flow-timeline";

const FOLDERS = ["src/components/marketing/run-flow", "src/components/marketing/savings"];
const exclude = [/__tests__/];
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

describe("RunFlow source", () => {
  it.each([
    ["a dollar figure", /\$\d/],
    ["a day label", /Day \d/],
    ["a clock time", /\b\d{1,2}:\d{2}\b/],
    ["a channel name", new RegExp(`["'\`](${CHANNELS_NAMED_IN_PUBLIC.map(escape).join("|")})["'\`]`)],
  ])("types no %s literal", (_label, pattern) => {
    const hits = FOLDERS.flatMap((dir) => grepSource(dir, pattern, { exclude }));
    expect(hits, formatHits(hits)).toEqual([]);
  });
});

describe("RunFlow stages and timeline", () => {
  it("names stages B to E with offer.steps, in order", () => {
    expect(RUN_FLOW_STAGES.slice(1, 5).map((s) => s.title)).toEqual([...offer.steps]);
    expect(RUN_FLOW_STAGES.map((s) => s.id)).toEqual([...STAGE_ORDER]);
  });

  it("fits every cue inside the clock and gives every stage a card", () => {
    for (const c of RUN_FLOW_CUES) {
      expect(c.at).toBeGreaterThanOrEqual(0);
      expect(c.at).toBeLessThan(RUN_FLOW_DURATION_MS);
    }
    for (const id of STAGE_ORDER) {
      const card = RUN_FLOW_CUES.find((c) => c.key === `card-${id}`);
      expect(card?.at).toBe(STAGE_WINDOWS[id][0]);
    }
  });

  it("has contiguous stage windows and maps time to the stage playing", () => {
    STAGE_ORDER.forEach((id, i) => {
      if (i > 0) expect(STAGE_WINDOWS[id][0]).toBe(STAGE_WINDOWS[STAGE_ORDER[i - 1]!][1]);
      expect(stageAt(STAGE_WINDOWS[id][0])).toBe(id);
    });
    expect(stageAt(RUN_FLOW_DURATION_MS)).toBeNull();
  });
});

describe("RunFlow first paint", () => {
  const full = renderToStaticMarkup(<RunFlow idPrefix="t" variant="full" />);
  const compact = renderToStaticMarkup(<RunFlow idPrefix="t" variant="compact" />);

  it("is not armed and has no transport controls", () => {
    expect(full).not.toContain("is-armed");
    expect(full).not.toMatch(/aria-label="(Previous stage|Next stage|Pause|Play)"/);
    expect(full).toContain('role="img"');
  });

  it("shows every stage and every signed row in full", () => {
    for (const s of RUN_FLOW_STAGES) expect(full).toContain(s.title);
    for (const r of SIGNED_ROWS) expect(full).toContain(r.ref);
    expect(full).toContain("Example data");
  });

  it("shows three rows and the rest as a count in compact", () => {
    expect(compact).toContain(`and ${SIGNED_ROWS.length - 3} more`);
    expect(compact).not.toContain(SIGNED_ROWS[3]!.ref);
  });
});
