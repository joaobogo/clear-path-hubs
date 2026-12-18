import { Check, Minus, Plus, X } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  INLINE_CURRENCIES,
  INLINE_KIND,
  INLINE_LABEL,
  INLINE_PERIODS,
  addChips,
  draftFor,
  inlineDisplay,
  inlineError,
  inlinePatch,
  inlinePillOptions,
  removeChip,
  stepOfficeDays,
  MAX_OFFICE_DAYS,
  MIN_OFFICE_DAYS,
  type InlineDraft,
  type InlineRowKey,
  type InlineValues,
} from "@/lib/positions/role-inline-edit";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DayMonthYearInput } from "@/components/positions/day-month-year-input";

/**
 * Edit in place (test report 18 Dec, "Intake editing is not in place").
 * "Change", or the value itself, turns the row into its control right there;
 * ✓ Save writes it, Esc puts it back. A small tick says it was saved.
 *
 * Nothing here moves the page (test report 18 Dec: rows scrolled it
 * 200–270px): focus never scrolls (preventScroll), "Change" keeps its place
 * while the row is open, and the tick sits beside it on the same line.
 *
 * onSave answers "saved" when the role was written, "kept" when the change is
 * in the form and is saved with the role (the role still misses something it
 * needs before it can be saved). It throws when the save failed: the row stays
 * open with the message.
 */
export type InlineSaveResult = "saved" | "kept";
export type InlineSave = (
  key: InlineRowKey,
  patch: Partial<InlineValues>,
) => Promise<InlineSaveResult>;

export function InlineSummaryRows({
  rows,
  values,
  onSave,
  onAdvanced,
  disabled = false,
  labels,
  scoredNote = false,
}: {
  rows: readonly InlineRowKey[];
  values: InlineValues;
  /** Without it the rows are read-only and "Change" opens the full form. */
  onSave?: InlineSave;
  /** Opens the full form at the row's control (the description always does). */
  onAdvanced?: (key: InlineRowKey) => void;
  disabled?: boolean;
  /** Row labels to use instead of the defaults. */
  labels?: Partial<Record<InlineRowKey, string>>;
  /** Say under the must-haves that candidates are scored against them (QA 18 Dec round 3, item 3). */
  scoredNote?: boolean;
}) {
  const [open, setOpen] = useState<InlineRowKey | null>(null);
  return (
    <dl className="divide-y divide-border/60 text-sm" data-testid="inline-summary-rows">
      {rows.map((k) => (
        <Fragment key={k}>
          <InlineRow
            rowKey={k}
            label={labels?.[k] ?? INLINE_LABEL[k]}
            values={values}
            open={open === k}
            onOpen={() => setOpen(k)}
            onClose={() => setOpen((cur) => (cur === k ? null : cur))}
            onSave={onSave}
            onAdvanced={onAdvanced}
            disabled={disabled}
          />
          {scoredNote && k === "must_have_skills" ? (
            <div className="pb-2 text-xs text-muted-foreground" data-testid="must-have-scored-note">
              Candidates are scored against these.
            </div>
          ) : null}
        </Fragment>
      ))}
    </dl>
  );
}

function InlineRow({
  rowKey,
  label,
  values,
  open,
  onOpen,
  onClose,
  onSave,
  onAdvanced,
  disabled,
}: {
  rowKey: InlineRowKey;
  label: string;
  values: InlineValues;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSave?: InlineSave;
  onAdvanced?: (key: InlineRowKey) => void;
  disabled: boolean;
}) {
  const inline = !!onSave && INLINE_KIND[rowKey] !== "advanced";
  const [draft, setDraft] = useState<InlineDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [tick, setTick] = useState<InlineSaveResult | null>(null);
  const changeRef = useRef<HTMLButtonElement>(null);
  const editRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!tick) return;
    const t = window.setTimeout(() => setTick(null), 2600);
    return () => window.clearTimeout(t);
  }, [tick]);

  // Opening puts the cursor in the row's first control, without scrolling.
  useEffect(() => {
    if (!open) return;
    const root = editRef.current;
    const el =
      root?.querySelector<HTMLElement>("[aria-pressed='true']") ??
      root?.querySelector<HTMLElement>("input, [role='combobox'], button[aria-pressed]");
    el?.focus({ preventScroll: true });
  }, [open]);
  const refocusChange = () =>
    window.setTimeout(() => changeRef.current?.focus({ preventScroll: true }), 0);

  const start = () => {
    if (disabled) return;
    if (!inline) {
      onAdvanced?.(rowKey);
      return;
    }
    setDraft(draftFor(rowKey, values));
    setError(null);
    setTick(null);
    onOpen();
  };
  const cancel = () => {
    setDraft(null);
    setError(null);
    onClose();
    refocusChange();
  };
  const commit = async () => {
    if (!draft || !onSave || saving) return;
    const problem = inlineError(rowKey, draft);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await onSave(rowKey, inlinePatch(rowKey, draft));
      setTick(res);
      setDraft(null);
      onClose();
      refocusChange();
    } catch (e) {
      const msg = e instanceof Error ? e.message.replace(/^Error: /, "") : "";
      setError(msg && msg.length < 200 ? msg : "We couldn't save that. Try again.");
    } finally {
      setSaving(false);
    }
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // Esc inside an open list (currency, pay period) closes that list only:
    // its keys reach here through the portal, from outside this box.
    if (e.key === "Escape" && editRef.current?.contains(e.target as Node)) {
      e.preventDefault();
      e.stopPropagation();
      cancel();
    }
  };

  const display = inlineDisplay(rowKey, values) || "Not set";
  const editing = open && draft;

  return (
    <div className="py-2" data-row={rowKey} data-state={editing ? "editing" : "view"}>
      {/* Top-aligned: a value that wraps (must-haves) keeps its label on its
          first line, not its last (QA round 3: label bottom-aligned). The
          label's 2px nudge lines its 12px text up with the 14px value. */}
      <div className="flex flex-wrap items-start gap-x-3 gap-y-0.5">
        <dt className="w-32 shrink-0 pt-[3px] text-xs font-medium uppercase leading-4 tracking-wide text-muted-foreground">
          {label}
        </dt>
        <dd className="min-w-0 flex-1 break-words">
          {editing ? (
            <span className="sr-only">{display}</span>
          ) : inline && !disabled ? (
            <button
              type="button"
              onClick={start}
              className="rounded text-left hover:underline hover:decoration-dotted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              aria-label={`${label}: ${display}. Change`}
            >
              {display}
            </button>
          ) : (
            display
          )}
        </dd>
        {/* One line that never wraps: the tick and "Change" keep their
            place, and "Change" stays (hidden) while the row is open so the
            line keeps its height. */}
        <span className="ml-auto inline-flex shrink-0 items-center gap-3 whitespace-nowrap pt-0.5">
          {tick ? (
            <span
              role="status"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400"
              data-testid="inline-saved"
            >
              <Check className="h-3.5 w-3.5" aria-hidden />
              {tick === "saved" ? "Saved" : "Updated · saved with the role"}
            </span>
          ) : null}
          <button
            ref={changeRef}
            type="button"
            onClick={start}
            disabled={disabled || !!editing}
            aria-hidden={editing ? true : undefined}
            tabIndex={editing ? -1 : undefined}
            className={
              "text-xs text-primary hover:underline disabled:opacity-50" +
              (editing ? " invisible" : "")
            }
          >
            Change
          </button>
        </span>
      </div>
      {editing ? (
        <div
          ref={editRef}
          onKeyDown={onKeyDown}
          className="mt-2 space-y-2 rounded-lg border border-primary/30 bg-background p-3"
          role="group"
          aria-label={`Change ${label.toLowerCase()}`}
        >
          <RowControl
            rowKey={rowKey}
            label={label}
            draft={draft}
            setDraft={setDraft}
            onEnter={() => void commit()}
          />
          {error ? (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void commit()}
              disabled={saving}
              className="inline-flex min-w-[5.5rem] items-center justify-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              data-testid="inline-save"
            >
              <Check className="h-3.5 w-3.5" aria-hidden />
              {saving ? "Saving…" : "Save"}
            </button>
            <button
              type="button"
              onClick={cancel}
              disabled={saving}
              className="rounded-md px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              Cancel <span className="text-[10px] opacity-70">(Esc)</span>
            </button>
            {onAdvanced ? (
              <button
                type="button"
                onClick={() => {
                  cancel();
                  onAdvanced(rowKey);
                }}
                className="ml-auto text-xs text-muted-foreground hover:text-foreground hover:underline"
              >
                More options
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

const inputCls =
  "h-9 rounded-md border border-input bg-background px-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

function RowControl({
  rowKey,
  label,
  draft,
  setDraft,
  onEnter,
}: {
  rowKey: InlineRowKey;
  label: string;
  draft: InlineDraft;
  setDraft: (d: InlineDraft) => void;
  onEnter: () => void;
}): ReactNode {
  const enter = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      onEnter();
    }
  };
  if (draft.kind === "salary") {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={draft.currency || undefined}
          onValueChange={(v) => setDraft({ ...draft, currency: v })}
        >
          <SelectTrigger aria-label="Currency" className="h-9 w-auto min-w-[5.5rem] md:h-9">
            <SelectValue placeholder="Currency" />
          </SelectTrigger>
          <SelectContent>
            {INLINE_CURRENCIES.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <input
          aria-label="Salary from"
          inputMode="numeric"
          className={`${inputCls} w-28`}
          placeholder="From"
          value={draft.min}
          onChange={(e) => setDraft({ ...draft, min: e.target.value.replace(/[^\d.]/g, "") })}
          onKeyDown={enter}
        />
        <span aria-hidden className="text-muted-foreground">
          –
        </span>
        <input
          aria-label="Salary to"
          inputMode="numeric"
          className={`${inputCls} w-28`}
          placeholder="To"
          value={draft.max}
          onChange={(e) => setDraft({ ...draft, max: e.target.value.replace(/[^\d.]/g, "") })}
          onKeyDown={enter}
        />
        <Select
          value={draft.period || undefined}
          onValueChange={(v) => setDraft({ ...draft, period: v })}
        >
          <SelectTrigger aria-label="Pay period" className="h-9 w-auto min-w-[7.5rem] md:h-9">
            <SelectValue placeholder="Per…" />
          </SelectTrigger>
          <SelectContent>
            {INLINE_PERIODS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  }
  if (draft.kind === "chips")
    return <ChipsControl label={label} draft={draft} setDraft={setDraft} />;
  if (draft.kind === "work") return <WorkControl label={label} draft={draft} setDraft={setDraft} />;
  if (draft.kind === "pills") {
    const options = inlinePillOptions(rowKey);
    return (
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {options.map((o) => {
          const on = draft.value.toLowerCase() === o.value.toLowerCase();
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() => setDraft({ ...draft, value: o.value })}
              className={
                "rounded-full border px-3 py-1 text-xs transition-colors " +
                (on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background hover:border-primary/50 hover:bg-primary/5")
              }
            >
              {o.label}
            </button>
          );
        })}
      </div>
    );
  }
  if (draft.kind === "date") {
    // Day, month, year in that order, whatever the browser's language.
    return (
      <DayMonthYearInput
        label={label}
        value={draft.value}
        onChange={(iso) => setDraft({ ...draft, value: iso })}
        onEnter={onEnter}
      />
    );
  }
  return (
    <input
      aria-label={label}
      type="text"
      className={`${inputCls} w-full max-w-md`}
      value={draft.value}
      maxLength={200}
      onChange={(e) => setDraft({ ...draft, value: e.target.value })}
      onKeyDown={enter}
    />
  );
}

/**
 * Work arrangement: the three pills, and for a hybrid role a small stepper
 * for the days in the office, 1 to 5 (QA round 3, A1).
 */
function WorkControl({
  label,
  draft,
  setDraft,
}: {
  label: string;
  draft: Extract<InlineDraft, { kind: "work" }>;
  setDraft: (d: InlineDraft) => void;
}) {
  const options = inlinePillOptions("work_model");
  const days = draft.days;
  const stepBtn =
    "inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:text-foreground disabled:opacity-40";
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
        {options.map((o) => {
          const on = draft.value.toLowerCase() === o.value.toLowerCase();
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              onClick={() =>
                setDraft({
                  ...draft,
                  value: o.value,
                  // Never guessed: unknown days stay unknown until set.
                  days: o.value === "hybrid" ? draft.days : "",
                })
              }
              className={
                "rounded-full border px-3 py-1 text-xs transition-colors " +
                (on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background hover:border-primary/50 hover:bg-primary/5")
              }
            >
              {o.label}
            </button>
          );
        })}
      </div>
      {draft.value === "hybrid" ? (
        <div className="flex items-center gap-2 text-xs" data-testid="office-days-stepper">
          <span className="text-muted-foreground" id="office-days-label">
            Days in the office each week
          </span>
          <button
            type="button"
            className={stepBtn}
            aria-label="One day fewer"
            disabled={days === "" || days <= MIN_OFFICE_DAYS}
            onClick={() => setDraft({ ...draft, days: stepOfficeDays(days, -1) })}
          >
            <Minus className="h-3.5 w-3.5" aria-hidden />
          </button>
          <output
            aria-labelledby="office-days-label"
            aria-live="polite"
            className="w-6 text-center text-sm font-medium tabular-nums"
          >
            {days === "" ? "–" : days}
          </output>
          <button
            type="button"
            className={stepBtn}
            aria-label="One day more"
            disabled={days !== "" && days >= MAX_OFFICE_DAYS}
            onClick={() => setDraft({ ...draft, days: stepOfficeDays(days, 1) })}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ChipsControl({
  label,
  draft,
  setDraft,
}: {
  label: string;
  draft: Extract<InlineDraft, { kind: "chips" }>;
  setDraft: (d: InlineDraft) => void;
}) {
  const [typed, setTyped] = useState("");
  const add = () => {
    if (!typed.trim()) return;
    setDraft({ ...draft, value: addChips(draft.value, typed) });
    setTyped("");
  };
  return (
    <div className="space-y-2">
      <ul className="flex flex-wrap gap-1.5" aria-label={label}>
        {draft.value.map((v, i) => (
          <li
            key={`${v}-${i}`}
            className="inline-flex items-center gap-1 rounded-full bg-secondary py-1 pl-2.5 pr-1 text-xs"
          >
            <span>{v}</span>
            <button
              type="button"
              aria-label={`Remove ${v}`}
              onClick={() => setDraft({ ...draft, value: removeChip(draft.value, i) })}
              className="rounded-full p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
            >
              <X className="h-3 w-3" aria-hidden />
            </button>
          </li>
        ))}
        <li className="inline-flex items-center gap-1">
          <Plus className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
          <input
            aria-label={`Add to ${label.toLowerCase()}`}
            className="h-7 w-36 rounded-full border border-dashed border-border bg-background px-2.5 text-xs focus-visible:border-primary focus-visible:outline-none"
            placeholder="add"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                add();
              }
            }}
            onBlur={add}
          />
        </li>
      </ul>
      <p className="text-[11px] text-muted-foreground">Press Enter after each one.</p>
    </div>
  );
}
