import { describe, expect, it } from "vitest";
import { RANGES, comparatorInput } from "@/components/marketing/agency-comparator";
import { compareCosts } from "@/lib/pricing-comparison";
import { AGENCY_LINE_CAP, buildSavingsReceipts } from "@/lib/savings/receipts";

function receiptsFor(values: { positions: number; hires: number; salary: number; agencyPct: number }) {
  const result = compareCosts(comparatorInput(values));
  const receipts = buildSavingsReceipts(result, values);
  if (!receipts) throw new Error("expected receipts");
  return { result, receipts };
}

const sum = (lines: readonly { amount: number }[]) => lines.reduce((n, l) => n + l.amount, 0);

describe("savings receipts", () => {
  it("agency lines add up to the calculator's agency total, at every hire count", () => {
    for (let hires = RANGES.hires.min; hires <= RANGES.hires.max; hires++) {
      for (const salary of [RANGES.salary.min, 87_500, 120_000, RANGES.salary.max]) {
        for (const agencyPct of [RANGES.agencyPct.min, 17, 25, RANGES.agencyPct.max]) {
          const { result, receipts } = receiptsFor({ positions: 5, hires, salary, agencyPct });
          if (result.status === "invalid") throw new Error("invalid");
          expect(sum(receipts.agency.lines)).toBe(result.agencyTotalUsd);
          expect(receipts.agency.total).toBe(result.agencyTotalUsd);
          expect(receipts.agency.lines.length).toBeLessThanOrEqual(AGENCY_LINE_CAP + 1);
        }
      }
    }
  });

  it("prints one line per hire up to the cap, then one '+N more hires' line", () => {
    const { receipts } = receiptsFor({ positions: 5, hires: 30, salary: 100_000, agencyPct: 20 });
    expect(receipts.agency.lines).toHaveLength(AGENCY_LINE_CAP + 1);
    const last = receipts.agency.lines.at(-1)!;
    expect(last.label).toBe(`+${30 - AGENCY_LINE_CAP} more hires`);
    expect(last.amount).toBe(20_000 * (30 - AGENCY_LINE_CAP));
  });

  it("the TaaSFlow total is the calculator's TaaSFlow total, with three $0.00 lines", () => {
    for (const positions of [1, 2, 10, 11, 37, 100]) {
      const { result, receipts } = receiptsFor({ positions, hires: 8, salary: 120_000, agencyPct: 25 });
      if (result.status !== "ok") throw new Error("expected a priced result");
      expect(receipts.taasflow?.total).toBe(result.taasTotalUsd);
      expect(sum(receipts.taasflow!.lines)).toBe(result.taasTotalUsd);
      expect(receipts.taasflow!.lines.filter((l) => l.amount === 0).map((l) => l.label)).toEqual([
        "Placement fee",
        "Percentage of salary",
        "Success fee",
      ]);
    }
  });
});
