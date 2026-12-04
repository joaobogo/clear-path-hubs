/**
 * The two invoices on /savings, built from the one comparison result.
 *
 * Both totals come from `compareCosts(comparatorInput(values))`; nothing here
 * re-derives a price. The agency invoice prints one line per hire up to
 * AGENCY_LINE_CAP, then one "+N more hires" line carrying the rest, so the
 * lines always add up to the agency total even when rounding differs.
 */
import type { ReceiptLine } from "@/components/signature/receipt";
import type { ComparatorValues } from "@/components/marketing/agency-comparator";
import { formatUsdExact } from "@/config/pricing-core";
import type { ComparisonResult } from "@/lib/pricing-comparison";

export const AGENCY_LINE_CAP = 12;

export type SavingsReceipts = {
  agency: { lines: ReceiptLine[]; total: number; subtitle: string };
  /** Null above the largest package: there is no TaaSFlow price to print. */
  taasflow: { lines: ReceiptLine[]; total: number; subtitle: string } | null;
};

export function buildSavingsReceipts(
  result: ComparisonResult,
  values: ComparatorValues,
): SavingsReceipts | null {
  if (result.status === "invalid") return null;
  const total = result.agencyTotalUsd;
  const feePerHire = Math.round((values.salary * values.agencyPct) / 100);
  const shown = Math.min(result.hires, AGENCY_LINE_CAP);
  const rest = result.hires - shown;
  const lines: ReceiptLine[] = [];
  for (let i = 0; i < shown; i++) {
    lines.push({ label: `Placement fee, hire ${i + 1}`, amount: feePerHire });
  }
  if (rest > 0) {
    lines.push({ label: `+${rest} more ${rest === 1 ? "hire" : "hires"}`, amount: feePerHire * rest });
  }
  // Rounding: the total is rounded once over all hires; the last line absorbs any cent.
  const sum = lines.reduce((n, l) => n + l.amount, 0);
  const last = lines[lines.length - 1];
  if (last && sum !== total) last.amount += total - sum;

  const agency = {
    lines,
    total,
    subtitle: `${result.hires} ${result.hires === 1 ? "hire" : "hires"}, ${values.agencyPct}% of ${formatUsdExact(values.salary)} each`,
  };

  if (result.status !== "ok") return { agency, taasflow: null };

  return {
    agency,
    taasflow: {
      lines: [
        { label: `Package, ${result.packageLabel.toLowerCase()} × ${result.months} months`, amount: result.taasTotalUsd },
        { label: "Placement fee", amount: 0 },
        { label: "Percentage of salary", amount: 0 },
        { label: "Success fee", amount: 0 },
      ],
      total: result.taasTotalUsd,
      subtitle: `${result.hires} ${result.hires === 1 ? "hire" : "hires"}, one monthly package`,
    },
  };
}
