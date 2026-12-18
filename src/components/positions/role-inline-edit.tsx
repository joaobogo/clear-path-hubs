import { Check, Plus, X } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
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
  type InlineDraft,
  type InlineRowKey,
  type InlineValues,
} from "@/lib/positions/role-inline-edit";

/**
 * Edit in place (test report 18 Dec, "Intake editing is not in place").
 * "Change", or the value itself, turns the row into its control right there;
 * ✓ Save writes it, Esc puts it back. A small tick says it was saved.
 *
 * onSave answers "saved" when the role was written, "kept" when the change is
 * in the form and is saved with the role (the role still misses something it
 * needs before it can be saved). It throws when the save failed: the row stays
 * open with the message.
 */
export type InlineSaveResult = "saved" | "kept";
export type InlineSave = (key: InlineRowKey, patch: Partial<InlineValues>) => Promise<InlineSaveResult>;

export function InlineSummaryRows({
  rows,
  values,
  onSave,
  onAdvanced,
  disabled = false,
  labels,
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
}) {
  const [open, setOpen] = useState<InlineRowKey | null>(null);
  return (
    <dl className="divide-y divide-border/60 text-sm" data-testid="inline-summary-rows">
      {rows.map((k) => (
        <InlineRow
          key={k}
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

  // Opening puts the cursor in the row's first control.
  useEffect(() => {
    if (!open) return;
    const root = editRef.current;
    const el =
      root?.querySelector<HTMLElement>("[aria-pressed='true']") ??
      root?.querySelector<HTMLElement>("input, select, button[aria-pressed]");
    el?.focus();
  }, [open]);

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
    window.setTimeout(() => changeRef.current?.focus(), 0);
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
      window.setTimeout(() => changeRef.current?.focus(), 0);
    } catch (e) {
      const msg = e instanceof Error ? e.message.replace(/^Error: /, "") : "";
      setError(msg && msg.length < 200 ? msg : "We couldn't save that. Try again.");
    } finally {
      setSaving(false);
    }
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      cancel();
    }
  };

  const display = inlineDisplay(rowKey, values) || "Not set";
  const editing = open && draft;

  return (
    <div className="py-2" data-row={rowKey} data-state={editing ? "editing" : "view"}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
        <dt className="w-32 shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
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
        {editing ? null : (
          <button
            ref={changeRef}
            type="button"
            onClick={start}
            disabled={disabled}
            className="text-xs text-primary hover:underline disabled:opacity-50"
          >
            Change
          </button>
        )}
      </div>
      {editing ? (
        <div
          ref={editRef}
          onKeyDown={onKeyDown}
          className="mt-2 space-y-2 rounded-lg border border-primary/30 bg-background p-3"
          role="group"
          aria-label={`Change ${label.toLowerCase()}`}
        >
          <RowControl rowKey={rowKey} label={label} draft={draft} setDraft={setDraft} onEnter={() => void commit()} />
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
        <select
          aria-label="Currency"
          className={inputCls}
          value={draft.currency}
          onChange={(e) => setDraft({ ...draft, currency: e.target.value })}
        >
          {INLINE_CURRENCIES.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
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
        <select
          aria-label="Pay period"
          className={inputCls}
          value={draft.period}
          onChange={(e) => setDraft({ ...draft, period: e.target.value })}
        >
          {INLINE_PERIODS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    );
  }
  if (draft.kind === "chips") return <ChipsControl label={label} draft={draft} setDraft={setDraft} />;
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
  return (
    <input
      aria-label={label}
      type={draft.kind === "date" ? "date" : "text"}
      className={`${inputCls} w-full max-w-md`}
      value={draft.value}
      maxLength={200}
      onChange={(e) => setDraft({ ...draft, value: e.target.value })}
      onKeyDown={enter}
    />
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
