import { describe, expect, it } from "vitest";
import {
  activationLookOn,
  isActivationPreviewHost,
  INTAKE_RADAR_LINES,
  WIZARD_RADAR_LINES,
  radarLine,
} from "@/lib/client/intake-v2";
import { INTAKE_STEPS } from "@/lib/express-intake-schema";

describe("Screen 1 · activation look is preview-only (John, 17 Dec: keep today's page live)", () => {
  it("is on for Lovable's editor preview and local hosts", () => {
    for (const h of [
      "id-preview--1dc5ee7e-1294-441c-8288-850e79e443f6.lovable.app",
      "preview--clear-path-hubs.lovable.app",
      "1dc5ee7e-1294-441c-8288-850e79e443f6.lovableproject.com",
      "localhost",
      "127.0.0.1",
    ]) {
      expect(isActivationPreviewHost(h), h).toBe(true);
    }
  });
  it("is never on for the published site or any other host", () => {
    for (const h of [
      "clear-path-hubs.lovable.app",
      "sourcing-suite-ai.lovable.app",
      "taasflow.com",
      "www.taasflow.com",
      "evil-id-preview--1dc5ee7e-1294-441c-8288-850e79e443f6.lovable.app.example.com",
      "lovableproject.com.example.com",
      "",
      null,
      undefined,
    ]) {
      expect(isActivationPreviewHost(h as string), String(h)).toBe(false);
    }
  });
  it("needs ?look=v2 as well as a preview host", () => {
    expect(activationLookOn("localhost", "v2")).toBe(true);
    expect(activationLookOn("localhost", undefined)).toBe(false);
    expect(activationLookOn("localhost", "v3")).toBe(false);
    expect(activationLookOn("clear-path-hubs.lovable.app", "v2")).toBe(false);
  });
});

describe("Screen 3 · one Deep Search Radar sentence per step", () => {
  it("covers every intake step in today's order", () => {
    for (const s of INTAKE_STEPS) expect(radarLine(INTAKE_RADAR_LINES, s.key)).toBeTruthy();
    expect(Object.keys(INTAKE_RADAR_LINES)).toEqual(INTAKE_STEPS.map((s) => s.key));
  });
  it("covers the four wizard steps", () => {
    expect([1, 2, 3, 4].map((n) => !!radarLine(WIZARD_RADAR_LINES, n))).toEqual([true, true, true, true]);
    expect(radarLine(WIZARD_RADAR_LINES, 9)).toBeNull();
  });
});
