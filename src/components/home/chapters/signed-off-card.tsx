import {
  PREVIEW_RUN_SIGNED_AT,
  REPRESENTATIVE_LABEL,
  SAMPLE_SHORTLIST,
  SAMPLE_SHORTLIST_ROLE,
} from "@/lib/previews/representative-fixtures";
import { useRevealOnView } from "@/lib/motion/use-motion";

/**
 * The signed-off top 10 as the product shows it: the list, each score, and
 * the recruiter's check. Replaces the stock photo in the sign-off chapter.
 * The rows land one after another and the check draws itself the first time
 * the card scrolls into view; otherwise it is simply the finished card.
 */
export function SignedOffCard() {
  const { ref, state } = useRevealOnView<HTMLDivElement>({ threshold: 0.35, settleMs: 1700 });
  return (
    <div
      ref={ref}
      data-run-reveal={state}
      className="run-card min-w-0 bg-white p-5 text-[color:var(--ink)] sm:p-6"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[color:var(--ink)] pb-3">
        <div className="min-w-0">
          <p className="text-base font-semibold">Top 10 · {SAMPLE_SHORTLIST_ROLE}</p>
          <p className="narrow mt-0.5 text-[13px] text-[color:var(--faint)]">
            {REPRESENTATIVE_LABEL}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold">
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-[color:var(--ink)] text-white">
            <svg
              className="signed-check"
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden
            >
              <path
                d="M3.5 8.5l3 3L12.5 5"
                pathLength={1}
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          Signed off
        </span>
      </div>
      <ol
        className="divide-y divide-[color:var(--rule)]"
        aria-label="Signed shortlist, example data"
      >
        {SAMPLE_SHORTLIST.map((c, i) => (
          <li
            key={c.ref}
            className="reveal-item flex h-9 items-center gap-3"
            style={{ ["--line-i" as string]: i }}
          >
            <span className="narrow num w-5 text-[13px] text-[color:var(--faint)]">{c.rank}</span>
            <span className="min-w-0 flex-1 truncate text-[15px]">
              {c.ref.replace(/^Example candidate /, "Candidate ")}
            </span>
            <span className="wide num w-8 text-right text-[15px] font-semibold tabular-nums">
              {c.score}
            </span>
          </li>
        ))}
      </ol>
      <p className="num mt-3 border-t border-[color:var(--rule)] pt-3 text-sm text-[color:var(--slate)]">
        Signed by a senior recruiter · {PREVIEW_RUN_SIGNED_AT}
      </p>
    </div>
  );
}
