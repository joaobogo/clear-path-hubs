import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { searchIntensityText, SearchIntensityView } from "../search-intensity-line";

describe("search intensity on the role page (decision 10A)", () => {
  const rows = [
    { position_id: "a", intensity: "aggressive" },
    { position_id: "b", intensity: null },
  ];
  it("reads the role's stored setting; a missing value is the database default, Standard", () => {
    expect(searchIntensityText(rows, "a")?.label).toBe("Aggressive");
    expect(searchIntensityText(rows, "b")?.label).toBe("Standard");
  });
  it("shows nothing for a role the read does not return, or before it loads", () => {
    expect(searchIntensityText(rows, "zzz")).toBeNull();
    expect(searchIntensityText(undefined, "a")).toBeNull();
    expect(searchIntensityText([{ position_id: "a", intensity: "turbo" }], "a")).toBeNull();
  });
  it("is read-only: no button, no form control", () => {
    const html = renderToStaticMarkup(<SearchIntensityView label="Standard" summary="Our normal pace." />);
    expect(html).toContain("Search intensity: ");
    expect(html).toContain("Standard");
    expect(html).not.toMatch(/<button|<input|<select|role="radio"/);
  });
});
