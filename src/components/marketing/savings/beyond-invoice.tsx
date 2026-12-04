import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { PublicPage, PublicSection } from "@/components/marketing/site-shell";
import {
  FIRST_SHORTLIST_TIMING,
  TIMING_FINE_PRINT,
  WHO_RUNS_THE_SEARCH_SHORT,
} from "@/config/offer-facts";

/**
 * Beyond the invoice: three things the totals above leave out, each stated
 * in published wording and each linked to the page that explains it. No
 * figure here that the offer files do not already publish (no hours saved,
 * no time-to-hire claim).
 */
const CARDS: readonly { eyebrow: string; title: string; body: string; note?: string; to: string; hash?: string; link: string }[] = [
  {
    eyebrow: "Time",
    title: "When the first shortlist arrives.",
    body: FIRST_SHORTLIST_TIMING,
    note: TIMING_FINE_PRINT,
    to: "/how-it-works",
    hash: "steps",
    link: "The four steps",
  },
  {
    eyebrow: "Your team's hours",
    title: "Who does the work.",
    body: WHO_RUNS_THE_SEARCH_SHORT,
    to: "/how-it-works",
    hash: "responsibilities",
    link: "Who does what",
  },
  {
    eyebrow: "Reuse",
    title: "Past finalists come first.",
    body: "Strong runners-up from one role are brought back in for the next.",
    to: "/talent-network",
    link: "The talent network",
  },
];

export function BeyondInvoice() {
  return (
    <PublicSection id="beyond-the-invoice" className="savings-section scroll-mt-24">
      <PublicPage>
        <div className="border-t border-[color:var(--rule)] pt-12">
          <h2 className="max-w-[20ch] text-[32px] leading-[1.08] text-[color:var(--ink)] sm:text-[40px] sm:leading-[1.04]">
            Beyond the invoice.
          </h2>
          <p className="mt-4 max-w-[640px] text-[17px] text-[color:var(--slate)]">
            Three things the totals above leave out.
          </p>
          <ul className="mt-10 grid gap-x-10 gap-y-10 md:grid-cols-3">
            {CARDS.map((c) => (
              <li key={c.eyebrow} className="savings-card flex flex-col border-t-2 border-[color:var(--blue-600)] pt-5">
                <p className="narrow text-[13px] font-medium text-[color:var(--faint)]">{c.eyebrow}</p>
                <h3 className="mt-2 text-xl font-semibold leading-snug text-[color:var(--ink)]">{c.title}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-[color:var(--slate)]">{c.body}</p>
                {c.note ? <p className="mt-2 text-[13px] leading-relaxed text-[color:var(--faint)]">{c.note}</p> : null}
                <Link
                  to={c.to}
                  hash={c.hash}
                  data-print-hide=""
                  className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-3 text-[15px] font-semibold text-[color:var(--blue-600)] underline underline-offset-4"
                >
                  {c.link}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </PublicPage>
    </PublicSection>
  );
}
