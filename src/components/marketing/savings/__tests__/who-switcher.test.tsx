/**
 * The /savings "Who are you?" switcher: one panel per URL value, copy taken
 * from the shared stakeholder and candidate content, and every panel present
 * for readers without JavaScript.
 */
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULTS } from "@/components/marketing/agency-comparator";
import { WHO_PANELS, WhoSwitcher } from "@/components/marketing/savings/who-switcher";
import { PROMISES } from "@/content/candidate-journey";
import { STAKEHOLDERS } from "@/content/stakeholders";
import { HUMAN_OVERSIGHT_NOTE } from "@/config/offer-facts";
import { SAVINGS_WHO } from "@/lib/savings/params";

const values = {
  positions: DEFAULTS.positions,
  hires: DEFAULTS.hires,
  salary: DEFAULTS.salary,
  agencyPct: DEFAULTS.agencyPct,
};

describe("WhoSwitcher", () => {
  it("has one panel per who= value, in order", () => {
    expect(WHO_PANELS.map((p) => p.key)).toEqual([...SAVINGS_WHO]);
  });

  it("uses only shared, published copy", () => {
    const published = new Set<string>([
      ...STAKEHOLDERS.flatMap((s) => [s.title, s.headline, ...s.proof]),
      ...PROMISES.flatMap((p) => [`${p.title}.`, p.body]),
      HUMAN_OVERSIGHT_NOTE,
    ]);
    for (const p of WHO_PANELS) {
      expect(published.has(p.title), p.title).toBe(true);
      for (const l of p.lines) expect(published.has(l), l).toBe(true);
    }
  });

  it("renders the chosen panel and a no-JS fallback with all five", () => {
    const html = renderToStaticMarkup(<WhoSwitcher value="hr" onChange={() => {}} values={values} />);
    expect(html).toContain("What each person on the hire gets.");
    expect(html).toContain("<noscript>");
    const fallback = html.slice(html.indexOf("<noscript>"));
    for (const p of WHO_PANELS) expect(fallback).toContain(p.tab);
  });
});
