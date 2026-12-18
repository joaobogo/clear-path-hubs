import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  TOAST_ACTION_MS,
  toastLift,
  toastZone,
  toastsToReplace,
  wantsActionDuration,
} from "@/components/ui/toast-policy";

const viewport = { width: 1150, height: 800 };
const zone = toastZone("bottom-center", 1150, 420);

describe("one toast system (QA 18 Dec round 3, spec 2)", () => {
  it("bottom centre, 420px wide band; full width on a phone", () => {
    expect(zone).toEqual({ left: 365, right: 785 });
    expect(toastZone("bottom-right", 1150, 356)).toEqual({ left: 770, right: 1126 });
    expect(toastZone("bottom-center", 390, 420)).toEqual({ left: 16, right: 374 });
  });

  it("24px up when nothing is in the way", () => {
    expect(toastLift({ viewport, base: 24, zone, toastHeight: 44, obstacles: [] })).toBe(24);
    // A button off to the side is not in the zone.
    const side = { top: 760, bottom: 790, left: 20, right: 120 };
    expect(toastLift({ viewport, base: 24, zone, toastHeight: 44, obstacles: [side] })).toBe(24);
  });

  it("16px above a sticky action bar", () => {
    const bar = { top: 736, bottom: 800, left: 240, right: 1150 };
    expect(toastLift({ viewport, base: 24, zone, toastHeight: 44, obstacles: [], bars: [bar] })).toBe(800 - 736 + 16);
  });

  it("lifts above a Save / Deploy button in its zone, then above the next one", () => {
    const save = { top: 750, bottom: 790, left: 600, right: 700 };
    const above = { top: 680, bottom: 720, left: 500, right: 560 };
    expect(toastLift({ viewport, base: 24, zone, toastHeight: 44, obstacles: [save] })).toBe(800 - 750 + 16);
    expect(toastLift({ viewport, base: 24, zone, toastHeight: 44, obstacles: [save, above] })).toBe(800 - 680 + 16);
  });

  it("never climbs past the cap", () => {
    const tall = { top: 100, bottom: 790, left: 400, right: 700 };
    expect(toastLift({ viewport, base: 24, zone, toastHeight: 44, obstacles: [tall], maxLift: 300 })).toBe(300);
  });

  it("lifts above the editor's [data-sticky-bar] and the phone's [data-phone-action-bar]", async () => {
    const { TOAST_BAR_SELECTOR } = await import("@/components/ui/toast-policy");
    expect(TOAST_BAR_SELECTOR).toContain("[data-sticky-bar]");
    expect(TOAST_BAR_SELECTOR).toContain("[data-phone-action-bar]");
  });

  it("one at a time: everything but the newest is replaced", () => {
    expect(toastsToReplace([{ id: 3 }, { id: 2 }, { id: 1 }])).toEqual([2, 1]);
    expect(toastsToReplace([{ id: "a" }])).toEqual([]);
  });

  it("6 s with an action, unless the toast set its own time", () => {
    expect(TOAST_ACTION_MS).toBe(6000);
    expect(wantsActionDuration({ action: { label: "Undo" } })).toBe(true);
    expect(wantsActionDuration({ action: { label: "Undo" }, duration: 9000 })).toBe(false);
    expect(wantsActionDuration({})).toBe(false);
  });

  it("the toaster runs the policy and the Radar skin shows one toast for 4 s", async () => {
    const sonner = readFileSync("src/components/ui/sonner.tsx", "utf8");
    expect(sonner).toContain("useToastPolicy(");
    expect(sonner).toContain("visibleToasts={1}");
    const { RADAR_TOAST_SKIN } = await import("@/components/client/mission/radar-toasts");
    expect(RADAR_TOAST_SKIN.visibleToasts).toBe(1);
    expect(RADAR_TOAST_SKIN.duration).toBe(4000);
    const css = readFileSync("src/styles/mission-control.css", "utf8");
    expect(css).toContain(".tf-mc.mc-toaster { width: min(420px, calc(100vw - 32px)); }");
  });

  it("Deploy says it in one toast, not two", () => {
    const wizard = readFileSync("src/components/positions/PositionEditWizard.tsx", "utf8");
    expect(wizard).toContain("if (!savingForSubmitRef.current) toast.success(");
    expect(wizard).toContain('toast.success("Role submitted for review.");');
  });
});
