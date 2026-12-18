import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  hasSeenOnboardingTourLocally,
  isNewRoleFlowPath,
  markOnboardingTourSeenLocally,
  onboardingTourSeenKey,
  shouldShowOnboardingTour,
  type OnboardingTourGateInput,
} from "@/lib/client/onboarding-tour-gate";

const base: OnboardingTourGateInput = {
  supportViewActive: false,
  hasActiveWorkspace: true,
  dismissedAt: null,
  hasRoles: true,
  pathname: "/client",
  seenLocally: false,
};

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    map,
  };
}

describe("welcome tour gate", () => {
  it("opens for a workspace with roles that never dismissed it", () => {
    expect(shouldShowOnboardingTour(base)).toBe(true);
  });

  it("never opens on the new-role screens", () => {
    for (const pathname of [
      "/client/positions/new",
      "/client/positions/new/",
      "/client/positions/new/step",
    ]) {
      expect(shouldShowOnboardingTour({ ...base, pathname }), pathname).toBe(false);
    }
    expect(isNewRoleFlowPath("/client/positions")).toBe(false);
    expect(isNewRoleFlowPath("/client/positions/newsletter")).toBe(false);
  });

  it("waits while the workspace has no roles, or the count is unknown", () => {
    expect(shouldShowOnboardingTour({ ...base, hasRoles: false })).toBe(false);
    expect(shouldShowOnboardingTour({ ...base, hasRoles: null })).toBe(false);
    expect(shouldShowOnboardingTour({ ...base, hasRoles: undefined })).toBe(false);
  });

  it("stays closed once dismissed on the server, or before the flag is read", () => {
    expect(shouldShowOnboardingTour({ ...base, dismissedAt: "2026-12-01T00:00:00Z" })).toBe(false);
    expect(shouldShowOnboardingTour({ ...base, dismissedAt: undefined })).toBe(false);
  });

  it("shows at most once per device and user", () => {
    expect(shouldShowOnboardingTour({ ...base, seenLocally: true })).toBe(false);
  });

  it("never opens in a support view or without an active workspace", () => {
    expect(shouldShowOnboardingTour({ ...base, supportViewActive: true })).toBe(false);
    expect(shouldShowOnboardingTour({ ...base, hasActiveWorkspace: false })).toBe(false);
  });
});

describe("local seen marker", () => {
  it("is keyed by user id", () => {
    const storage = memoryStorage();
    markOnboardingTourSeenLocally(storage, "user-a");
    expect(storage.map.has(onboardingTourSeenKey("user-a"))).toBe(true);
    expect(hasSeenOnboardingTourLocally(storage, "user-a")).toBe(true);
    expect(hasSeenOnboardingTourLocally(storage, "user-b")).toBe(false);
  });

  it("does nothing without a user or storage, and survives a throwing storage", () => {
    const storage = memoryStorage();
    markOnboardingTourSeenLocally(storage, null);
    expect(storage.map.size).toBe(0);
    expect(hasSeenOnboardingTourLocally(null, "user-a")).toBe(false);
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };
    expect(() => markOnboardingTourSeenLocally(broken, "user-a")).not.toThrow();
    expect(hasSeenOnboardingTourLocally(broken, "user-a")).toBe(false);
  });
});

describe("workspace layout wiring", () => {
  const layout = readFileSync("src/routes/_authenticated/client.tsx", "utf8");

  it("gates the modal through the tour gate, latched once opened", () => {
    expect(layout).toMatch(/shouldShowOnboardingTour\(/);
    expect(layout).toMatch(/markOnboardingTourSeenLocally\(window\.localStorage, tourUserId\)/);
    expect(layout).toMatch(/const showOnboarding = tourOpened &&/);
  });

  it("decides from a fresh context read, not the warm-start copy", () => {
    expect(layout).toMatch(/ctxFetchedAfterMount &&\s*shouldShowOnboardingTour/);
  });
});
