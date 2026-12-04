import { describe, expect, it } from "vitest";
import { DEFAULTS, RANGES } from "@/components/marketing/agency-comparator";
import {
  LABEL_MAX,
  clampSnap,
  hasSavingsParams,
  initialValuesFrom,
  parseSavingsSearch,
  preparedForLine,
  sanitizeLabel,
  savingsShareUrl,
  toSavingsSearch,
} from "@/lib/savings/params";

describe("clampSnap", () => {
  it("snaps salary to the slider step from its minimum", () => {
    expect(clampSnap("87400", RANGES.salary)).toBe(85_000);
    expect(clampSnap("87500", RANGES.salary)).toBe(90_000);
    expect(clampSnap(87_500, RANGES.salary)).toBe(90_000);
  });

  it("clamps into the range", () => {
    expect(clampSnap("0", RANGES.positions)).toBe(RANGES.positions.min);
    expect(clampSnap("100000", RANGES.hires)).toBe(RANGES.hires.max);
    expect(clampSnap("-5", RANGES.agencyPct)).toBe(RANGES.agencyPct.min);
    expect(clampSnap("9999999", RANGES.salary)).toBe(RANGES.salary.max);
  });

  it("gives undefined for values that are not one number", () => {
    for (const bad of ["abc", "", "   ", "NaN", "Infinity", "-Infinity", ["5", "6"], null, undefined, true, {}]) {
      expect(clampSnap(bad, RANGES.positions), JSON.stringify(bad)).toBeUndefined();
    }
    expect(clampSnap(Number.NaN, RANGES.positions)).toBeUndefined();
    expect(clampSnap(Number.POSITIVE_INFINITY, RANGES.positions)).toBeUndefined();
  });
});

describe("sanitizeLabel", () => {
  it("strips markup and keeps the text", () => {
    expect(sanitizeLabel("<b>x</b>", LABEL_MAX.for)).toBe("x");
    expect(sanitizeLabel('<script>alert("1")</script>Acme', LABEL_MAX.for)).toBe("alert( 1 ) Acme");
    expect(sanitizeLabel("<img src=x onerror=alert(1)>", LABEL_MAX.for)).toBeUndefined();
  });

  it("strips links, domains and emoji", () => {
    expect(sanitizeLabel("Acme https://evil.example/path", LABEL_MAX.for)).toBe("Acme");
    expect(sanitizeLabel("Acme www.evil.com", LABEL_MAX.for)).toBe("Acme");
    expect(sanitizeLabel("Visit evil.com now", LABEL_MAX.for)).toBe("Visit now");
    expect(sanitizeLabel("Acme 🚀🎉 Ltd", LABEL_MAX.for)).toBe("Acme Ltd");
  });

  it("keeps names in any script and ordinary punctuation", () => {
    expect(sanitizeLabel("José O’Neil-Smith", LABEL_MAX.name)).toBe("José O’Neil-Smith");
    expect(sanitizeLabel("Smith & Co.", LABEL_MAX.for)).toBe("Smith & Co.");
  });

  it("caps the length", () => {
    expect(sanitizeLabel("a".repeat(200), LABEL_MAX.for)).toHaveLength(LABEL_MAX.for);
    expect(sanitizeLabel("b".repeat(200), LABEL_MAX.name)).toHaveLength(LABEL_MAX.name);
  });

  it("gives undefined for non-strings and empty results", () => {
    expect(sanitizeLabel(["Acme"], LABEL_MAX.for)).toBeUndefined();
    expect(sanitizeLabel(42, LABEL_MAX.for)).toBeUndefined();
    expect(sanitizeLabel("   ", LABEL_MAX.for)).toBeUndefined();
  });
});

describe("parseSavingsSearch", () => {
  it("never throws and drops what it cannot read", () => {
    expect(parseSavingsSearch({ pos: "abc", hires: [], salary: "", fee: "Infinity", who: "ceo" })).toEqual({});
    expect(() => parseSavingsSearch(undefined as unknown as Record<string, unknown>)).not.toThrow();
  });

  it("overrides an unreadable raw value rather than leaving it out", () => {
    // TanStack Router spreads the raw query under the validated search, so a
    // key that is merely absent would let the raw string through.
    const raw = { pos: "abc", for: "<b>x</b>", utm_source: "mail" };
    const merged = { ...raw, ...parseSavingsSearch(raw) };
    expect(merged.pos).toBeUndefined();
    expect(merged.for).toBe("x");
    expect(merged.utm_source).toBe("mail");
  });

  it("reads a personalised link", () => {
    expect(
      parseSavingsSearch({ for: "Acme", name: "Sarah", pos: "5", hires: "8", salary: "120000", fee: "25", who: "finance" }),
    ).toEqual({ for: "Acme", name: "Sarah", pos: 5, hires: 8, salary: 120_000, fee: 25, who: "finance" });
  });

  it("turns markup in a label into text only", () => {
    expect(parseSavingsSearch({ for: "<b>x</b>" }).for).toBe("x");
  });

  it("round-trips the four calculator values", () => {
    const values = { positions: 7, hires: 12, salary: 95_000, agencyPct: 22 };
    const search = parseSavingsSearch(
      Object.fromEntries(Object.entries(toSavingsSearch(values)).map(([k, v]) => [k, String(v)])),
    );
    expect(initialValuesFrom(search)).toEqual(values);
  });

  it("round-trips the defaults", () => {
    const values = {
      positions: DEFAULTS.positions,
      hires: DEFAULTS.hires,
      salary: DEFAULTS.salary,
      agencyPct: DEFAULTS.agencyPct,
    };
    expect(initialValuesFrom(parseSavingsSearch(toSavingsSearch(values)))).toEqual(values);
  });
});

describe("hasSavingsParams", () => {
  it("is false only for a bare link", () => {
    expect(hasSavingsParams({})).toBe(false);
    expect(hasSavingsParams(parseSavingsSearch({ pos: "abc" }))).toBe(false);
    expect(hasSavingsParams({ pos: 3 })).toBe(true);
    expect(hasSavingsParams({ for: "Acme" })).toBe(true);
    expect(hasSavingsParams({ who: "hr" })).toBe(true);
  });
});

describe("share link", () => {
  it("carries the four values and the labels, and nothing else", () => {
    const url = new URL(
      savingsShareUrl("https://example.test", { positions: 5, hires: 8, salary: 120_000, agencyPct: 25 }, { for: "Acme", name: "Sarah" }),
    );
    expect(url.pathname).toBe("/savings");
    expect([...url.searchParams.keys()].sort()).toEqual(["fee", "for", "hires", "name", "pos", "salary"]);
  });

  it("states who it was prepared for", () => {
    expect(preparedForLine({ for: "Acme", name: "Sarah" })).toBe("Prepared for Sarah at Acme");
    expect(preparedForLine({ for: "Acme" })).toBe("Prepared for Acme");
    expect(preparedForLine({})).toBeNull();
  });
});
