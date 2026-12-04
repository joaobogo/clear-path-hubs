import { useMemo } from "react";
import { PublicPage, PublicSection } from "@/components/marketing/site-shell";
import { Receipt } from "@/components/signature/receipt";
import { comparatorInput, type ComparatorValues } from "@/components/marketing/agency-comparator";
import { Odometer } from "@/components/marketing/savings/odometer";
import { formatUsdExact } from "@/config/pricing-core";
import { compareCosts, describeDifference } from "@/lib/pricing-comparison";
import { buildSavingsReceipts } from "@/lib/savings/receipts";

/**
 * The calculator result as two invoices: an odometer headline, two bars
 * drawn to the same scale, and the receipts line by line. Every figure is
 * `compareCosts(comparatorInput(values))`, the same call the calculator
 * makes, so this section can never disagree with the result above it.
 */
export function SavingsReceipts({ values }: { values: ComparatorValues }) {
  const result = useMemo(() => compareCosts(comparatorInput(values)), [values]);
  const receipts = useMemo(() => buildSavingsReceipts(result, values), [result, values]);
  if (result.status === "invalid" || !receipts) return null;

  const priced = result.status === "ok" ? result : null;
  const max = Math.max(result.agencyTotalUsd, priced?.taasTotalUsd ?? 0, 1);
  const agencyShare = result.agencyTotalUsd / max;
  const taasShare = priced ? priced.taasTotalUsd / max : 0;
  const kept = priced && priced.differenceUsd > 0 ? priced.differenceUsd : 0;

  return (
    <PublicSection id="invoices" className="savings-section scroll-mt-24">
      <PublicPage>
        <div className="border-t border-[color:var(--rule)] pt-12">
          <h2 className="max-w-[20ch] text-[32px] leading-[1.08] text-[color:var(--ink)] sm:text-[40px] sm:leading-[1.04]">
            The same hires, two invoices.
          </h2>
          <p className="mt-4 max-w-[640px] text-[17px] text-[color:var(--slate)]">
            {priced
              ? `${priced.months} months of hiring, at the values you set above.`
              : result.explanation}
          </p>

          <div className="savings-result-grid mt-10 grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end lg:gap-16">
            <div className="min-w-0">
              {priced ? (
                kept > 0 ? (
                  <>
                    <p className="text-[15px] text-[color:var(--slate)]">What you keep</p>
                    <p className="wide mt-2 text-[clamp(44px,6vw,72px)] font-semibold leading-none text-[color:var(--blue-600)]">
                      <Odometer value={kept} />
                    </p>
                  </>
                ) : (
                  <p className="wide text-[clamp(28px,3.4vw,40px)] font-semibold leading-tight text-[color:var(--ink)]">
                    {describeDifference(priced.differenceUsd)}
                  </p>
                )
              ) : null}
              <p className="mt-3 max-w-[440px] text-[15px] leading-relaxed text-[color:var(--slate)]">
                {priced ? priced.explanation : null}
              </p>
            </div>

            {/* Both bars on one scale. The bracket spans the difference only when TaaSFlow costs less. */}
            <div className="min-w-0" role="img" aria-label={barsLabel(result.agencyTotalUsd, priced?.taasTotalUsd ?? null)}>
              <Bar label="Agency fees" amount={result.agencyTotalUsd} share={agencyShare} tone="agency" />
              {priced ? (
                <div className="mt-5">
                  <div className="relative">
                  <Bar label={`TaaSFlow, ${priced.packageLabel.toLowerCase()}`} amount={priced.taasTotalUsd} share={taasShare} tone="taas" />
                  {kept > 0 ? (
                    <div
                      aria-hidden
                      className="absolute top-[calc(100%+6px)] h-3 border-x border-b border-[color:var(--blue-600)]"
                      style={{ left: `${taasShare * 100}%`, width: `${(agencyShare - taasShare) * 100}%` }}
                    />
                  ) : null}
                  </div>
                  {kept > 0 ? (
                    <p
                      aria-hidden
                      className="mt-6 whitespace-nowrap text-right text-[13px] font-medium text-[color:var(--blue-600)]"
                      // Centred under the bracket when it is wide enough; otherwise flush right.
                      style={
                        agencyShare - taasShare >= 0.3
                          ? { marginLeft: `${taasShare * 100}%`, width: `${(agencyShare - taasShare) * 100}%`, textAlign: "center" }
                          : undefined
                      }
                    >
                      What you keep
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-14 grid items-start gap-10 md:grid-cols-2 md:gap-8 lg:gap-12">
            <div className="min-w-0">
              <Receipt
                title="An agency"
                subtitle={receipts.agency.subtitle}
                lines={receipts.agency.lines}
                total={{ label: "Total", amount: receipts.agency.total }}
                feed
                className="max-w-none"
              />
            </div>
            {receipts.taasflow ? (
              <div className="min-w-0">
                <Receipt
                  title="TaaSFlow"
                  subtitle={receipts.taasflow.subtitle}
                  lines={receipts.taasflow.lines}
                  total={{ label: "Total", amount: receipts.taasflow.total }}
                  tilt={-0.6}
                  className="max-w-none"
                  footer={<p>Prices from the published packages, before any annual-prepay discount.</p>}
                />
              </div>
            ) : null}
          </div>
        </div>
      </PublicPage>
    </PublicSection>
  );
}

function barsLabel(agency: number, taas: number | null): string {
  return taas === null
    ? `Agency fees ${formatUsdExact(agency)}. No TaaSFlow price above the largest package.`
    : `Agency fees ${formatUsdExact(agency)} against TaaSFlow ${formatUsdExact(taas)}.`;
}

function Bar({ label, amount, share, tone }: { label: string; amount: number; share: number; tone: "agency" | "taas" }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4 text-[15px]">
        <span className="min-w-0 text-[color:var(--slate)]">{label}</span>
        <span className="num shrink-0 font-semibold text-[color:var(--ink)]">{formatUsdExact(amount)}</span>
      </div>
      <div className="mt-2 h-4 w-full overflow-hidden rounded-[3px] bg-[color:var(--paper)]">
        <div
          className={
            "cost-bar h-full w-full " +
            (tone === "agency" ? "bg-[color:var(--rule-2)]" : "bg-[color:var(--blue-600)]")
          }
          style={{ transform: `scaleX(${Math.max(share, 0.004)})` }}
        />
      </div>
    </div>
  );
}
