/**
 * /pricing must render exactly as before the comparator learned to take
 * starting values: the default render and a render seeded with DEFAULTS are
 * the same markup, and the result it shows is the one compareCosts gives for
 * the configured defaults.
 */
import { describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));

import {
  AgencyComparator,
  DEFAULTS,
  DEFAULT_PRIVACY_NOTE,
  comparatorInput,
} from "@/components/marketing/agency-comparator";
import { compareCosts, describeDifference } from "@/lib/pricing-comparison";

const values = {
  positions: DEFAULTS.positions,
  hires: DEFAULTS.hires,
  salary: DEFAULTS.salary,
  agencyPct: DEFAULTS.agencyPct,
};

describe("AgencyComparator", () => {
  it("renders the same markup with no props and with initial=DEFAULTS", () => {
    expect(renderToStaticMarkup(<AgencyComparator initial={values} />)).toBe(
      renderToStaticMarkup(<AgencyComparator />),
    );
  });

  it("shows the result compareCosts gives for the configured defaults", () => {
    const html = renderToStaticMarkup(<AgencyComparator />);
    const result = compareCosts(comparatorInput(values));
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(html).toContain(describeDifference(result.differenceUsd));
    expect(html).toContain(DEFAULT_PRIVACY_NOTE);
  });

  it("starts from the values a shared link carries", () => {
    const seeded = { positions: 5, hires: 8, salary: 120_000, agencyPct: 25 };
    const html = renderToStaticMarkup(<AgencyComparator initial={seeded} />);
    const result = compareCosts(comparatorInput(seeded));
    if (result.status !== "ok") throw new Error("expected a priced result");
    expect(html).toContain(describeDifference(result.differenceUsd));
  });

  it("takes the page's privacy note and heading level", () => {
    const html = renderToStaticMarkup(<AgencyComparator privacyNote="Custom note." headingLevel={2} />);
    expect(html).toContain("Custom note.");
    expect(html).toMatch(/<h2[^>]*>Compare agency fees/);
  });
});
