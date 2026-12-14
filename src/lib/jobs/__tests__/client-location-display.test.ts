import { describe, expect, it } from "vitest";
import { clientLocationDisplay } from "@/lib/jobs/location-format";

describe("clientLocationDisplay (dashboard v2, F3)", () => {
  it("keeps city and country and drops the stray middle part", () => {
    expect(clientLocationDisplay("Lisboa, ir, Portugal")).toBe("Lisboa, Portugal");
    expect(clientLocationDisplay("São Paulo, SP, Brazil")).toBe("São Paulo, Brazil");
    expect(clientLocationDisplay("Chicago,IL,United States")).toBe("Chicago, United States");
  });

  it("leaves a clean city, country alone", () => {
    expect(clientLocationDisplay("Lisbon, Portugal")).toBe("Lisbon, Portugal");
    expect(clientLocationDisplay("Madrid")).toBe("Madrid");
  });

  it("removes empty pieces and repeats", () => {
    expect(clientLocationDisplay(" Porto , , Portugal ")).toBe("Porto, Portugal");
    expect(clientLocationDisplay("Portugal, Portugal")).toBe("Portugal");
  });

  it("returns null for nothing", () => {
    expect(clientLocationDisplay(null)).toBeNull();
    expect(clientLocationDisplay(" , ")).toBeNull();
  });
});
