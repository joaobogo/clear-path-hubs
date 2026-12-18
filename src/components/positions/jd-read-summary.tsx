import { Sparkles } from "lucide-react";
import type { JdPrefill } from "@/lib/positions/jd-prefill";
import {
  INLINE_ORDER,
  INLINE_STEP,
  filledRows,
  toInlineValues,
  type InlineRowKey,
} from "@/lib/positions/role-inline-edit";
import { InlineSummaryRows, type InlineSave } from "@/components/positions/role-inline-edit";

/**
 * "Here is what we read from your job description": every field the reader
 * filled, laid out in the order of the wizard. Shown right after New role →
 * Read my job description, above the wizard's last step.
 *
 * With onSave, each row edits in place ("Change" or the value turns the row
 * into its control; test report 18 Dec). Without it, "Change" opens the
 * field's control in the full form (onChange gets its step and field).
 * With persistent, the summary also shows when nothing was just read: every
 * part of the role that is filled, each time the editor opens.
 */
type Values = Record<string, unknown>;

/** A filled prefill field → its summary row (the four pay fields are one row). */
export function prefillRow(key: keyof JdPrefill): InlineRowKey | null {
  if (key === "budget_min" || key === "budget_max" || key === "currency" || key === "budget_period")
    return "salary";
  if (key === "read_title") return null;
  // "3 days a week in the office" is part of the work arrangement row.
  if (key === "onsite_days") return "work_model";
  return (INLINE_ORDER as readonly string[]).includes(key) ? (key as InlineRowKey) : null;
}

/** The rows to show: what was read, or (persistent) everything filled. */
export function summaryRows(
  filled: readonly (keyof JdPrefill)[],
  values: Values,
  persistent: boolean,
): InlineRowKey[] {
  const read = new Set(filled.map(prefillRow).filter((k): k is InlineRowKey => !!k));
  if (read.size > 0) return INLINE_ORDER.filter((k) => read.has(k));
  return persistent ? filledRows(toInlineValues(values)) : [];
}

export function JdReadSummary({
  filled,
  values,
  onChange,
  onDismiss,
  titleOffer = null,
  onUseTitle,
  onSave,
  persistent = false,
  disabled = false,
}: {
  filled: readonly (keyof JdPrefill)[];
  values: Values;
  /** Opens the row's control in the full form: its step and field. */
  onChange: (step: number, row: InlineRowKey) => void;
  onDismiss: () => void;
  /**
   * The title the description is for, when it clearly differs from the role's
   * title (jdTitleMismatch). Offered with a button; never applied on its own.
   */
  titleOffer?: string | null;
  onUseTitle?: (title: string) => void;
  /** Edit in place: saves one row's fields. */
  onSave?: InlineSave;
  /** Show every filled part when nothing was just read (each visit). */
  persistent?: boolean;
  disabled?: boolean;
}) {
  const justRead = filled.some((k) => prefillRow(k) !== null);
  const rows = summaryRows(filled, values, persistent);
  const offer = titleOffer && onUseTitle ? titleOffer : null;
  if (rows.length === 0 && !offer) return null;
  return (
    <section
      className="rounded-xl border border-primary/30 bg-primary/5 p-4"
      aria-labelledby="jd-read-heading"
      data-testid="jd-read-summary"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="jd-read-heading" className="flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-primary" aria-hidden />
            {justRead || !persistent ? "Read from your job description" : "Your role at a glance"}
          </h2>
          {rows.length > 0 ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {justRead || !persistent
                ? `We filled ${rows.length} ${rows.length === 1 ? "part" : "parts"} of the role. Check them, change anything that's off, then deploy.`
                : onSave
                  ? "Click any value to change it here. Every other detail is under Advanced settings below."
                  : "Check the details, change anything that's off, then deploy."}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs text-muted-foreground hover:text-foreground hover:underline"
        >
          Hide
        </button>
      </div>
      {offer ? (
        <div
          className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-primary/30 bg-background px-3 py-2 text-sm"
          role="status"
          data-testid="jd-title-offer"
        >
          <p className="min-w-0 flex-1">
            {`Your job description is for "${offer}". Use that as the role title?`}
          </p>
          <button
            type="button"
            onClick={() => onUseTitle?.(offer)}
            className="rounded-md border border-primary/40 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary/10"
          >
            Use this title
          </button>
        </div>
      ) : null}
      {rows.length > 0 ? (
        <div className="mt-3">
          <InlineSummaryRows
            rows={rows}
            values={toInlineValues(values)}
            onSave={onSave}
            onAdvanced={(k) => onChange(INLINE_STEP[k], k)}
            disabled={disabled}
            scoredNote
          />
        </div>
      ) : null}
    </section>
  );
}
