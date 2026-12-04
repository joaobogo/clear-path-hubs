import { useEffect, useId, useRef, useState } from "react";
import { Check, Link2, Printer } from "lucide-react";
import { toast } from "sonner";
import { RunButton, RunLinkButton } from "@/components/system/run-button";
import type { ComparatorValues } from "@/components/marketing/agency-comparator";
import { CTA_PRIMARY } from "@/config/cta";
import { LABEL_MAX, sanitizeLabel, savingsShareUrl, type SavingsSearch } from "@/lib/savings/params";
import { trackEvent } from "@/lib/tracking/pixels";

/** The analytics event for a copied link. It carries where it happened, never the values. */
export const SAVINGS_COPY_LINK_EVENT = "savings_link_copied";
export function copyLinkEventParams(): Record<string, string> {
  return { page_path: "/savings", surface: "share_bar" };
}

type Labels = Pick<SavingsSearch, "for" | "name">;

/**
 * Share bar (/savings): copy a link to these numbers, save the page as a PDF,
 * or start the pilot. "Prepare for a client" adds a company and a contact
 * name to the link; both are sanitised to plain text before they reach the URL.
 */
export function ShareBar({
  values,
  labels,
  onLabelsChange,
}: {
  values: ComparatorValues;
  labels: Labels;
  onLabelsChange: (labels: Labels) => void;
}) {
  const ids = useId();
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fallbackRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<{ for: string; name: string }>({
    for: labels.for ?? "",
    name: labels.name ?? "",
  });

  useEffect(() => {
    if (fallbackUrl) fallbackRef.current?.select();
  }, [fallbackUrl]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2400);
    return () => window.clearTimeout(t);
  }, [copied]);

  async function copyLink() {
    const url = savingsShareUrl(window.location.origin, values, labels);
    trackEvent(SAVINGS_COPY_LINK_EVENT, copyLinkEventParams());
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(url);
      setFallbackUrl(null);
      setCopied(true);
      toast.success("Link copied");
    } catch {
      // No clipboard permission: show the link to copy by hand.
      setFallbackUrl(url);
    }
  }

  function update(field: "for" | "name", raw: string) {
    const next = { ...draft, [field]: raw };
    setDraft(next);
    onLabelsChange({
      for: sanitizeLabel(next.for, LABEL_MAX.for),
      name: sanitizeLabel(next.name, LABEL_MAX.name),
    });
  }

  const carriesLabels = Boolean(labels.for || labels.name);

  return (
    <div data-print-hide="" className="border-y border-[color:var(--rule)] py-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <RunButton onClick={copyLink} variant="ghost" className="gap-2">
            {copied ? <Check className="h-4 w-4" aria-hidden /> : <Link2 className="h-4 w-4" aria-hidden />}
            Copy link to these numbers
          </RunButton>
          <RunButton onClick={() => window.print()} variant="ghost" className="gap-2">
            <Printer className="h-4 w-4" aria-hidden />
            Save as PDF
          </RunButton>
        </div>
        <RunLinkButton to={CTA_PRIMARY.to}>{CTA_PRIMARY.label}</RunLinkButton>
      </div>
      <p className="mt-3 text-sm text-[color:var(--slate)]">
        {carriesLabels
          ? "The link carries the four values above and the names you added, nothing else."
          : "The link carries the four values above and nothing else."}
      </p>
      {fallbackUrl ? (
        <div className="mt-3 max-w-xl">
          <label htmlFor={`${ids}-url`} className="text-sm font-medium text-[color:var(--ink)]">
            Copy this link
          </label>
          <input
            ref={fallbackRef}
            id={`${ids}-url`}
            readOnly
            value={fallbackUrl}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-1 min-h-11 w-full rounded-[var(--r-1)] border border-[color:var(--rule-2)] bg-white px-3 text-sm text-[color:var(--ink)]"
          />
        </div>
      ) : null}
      <details className="mt-4 max-w-xl">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-[color:var(--ink)]">
          Prepare for a client
        </summary>
        <div className="mt-2 grid gap-4 sm:grid-cols-2" data-clarity-mask="true" data-hj-suppress="">
          <div>
            <label htmlFor={`${ids}-for`} className="text-sm font-medium text-[color:var(--ink)]">
              Company
            </label>
            <input
              id={`${ids}-for`}
              type="text"
              autoComplete="off"
              maxLength={LABEL_MAX.for}
              value={draft.for}
              onChange={(e) => update("for", e.target.value)}
              className="mt-1 min-h-11 w-full rounded-[var(--r-1)] border border-[color:var(--rule-2)] bg-white px-3 text-[15px] text-[color:var(--ink)]"
            />
          </div>
          <div>
            <label htmlFor={`${ids}-name`} className="text-sm font-medium text-[color:var(--ink)]">
              Contact name
            </label>
            <input
              id={`${ids}-name`}
              type="text"
              autoComplete="off"
              maxLength={LABEL_MAX.name}
              value={draft.name}
              onChange={(e) => update("name", e.target.value)}
              className="mt-1 min-h-11 w-full rounded-[var(--r-1)] border border-[color:var(--rule-2)] bg-white px-3 text-[15px] text-[color:var(--ink)]"
            />
          </div>
          <p className="text-sm text-[color:var(--slate)] sm:col-span-2">
            Shown at the top of the page and the PDF as plain text. Links, markup and emoji are removed.
          </p>
        </div>
      </details>
    </div>
  );
}
