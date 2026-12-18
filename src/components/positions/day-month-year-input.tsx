import { useEffect, useState, type KeyboardEvent } from "react";
import { joinDmy, splitIsoDate, type DmyParts } from "@/lib/positions/dmy-date";

/**
 * A date asked day, month, year (en-GB order), stored as YYYY-MM-DD. Used by
 * the role editor instead of the browser's date box, whose order follows the
 * browser's language (test report 18 Dec).
 */
export function DayMonthYearInput({
  value,
  onChange,
  label,
  dataField,
  onEnter,
  className = "",
}: {
  value: string;
  onChange: (iso: string) => void;
  /** Read by screen readers before each part ("Start date, day"). */
  label: string;
  dataField?: string;
  onEnter?: () => void;
  className?: string;
}) {
  const [parts, setParts] = useState<DmyParts>(() => splitIsoDate(value));
  // Follow a value set from outside (a reload, a restored draft), but never
  // overwrite what is being typed.
  useEffect(() => {
    const typed = joinDmy(parts);
    if (typed !== null && typed !== value) setParts(splitIsoDate(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const update = (patch: Partial<DmyParts>) => {
    const next = { ...parts, ...patch };
    setParts(next);
    const iso = joinDmy(next);
    if (iso !== null && iso !== value) onChange(iso);
  };
  const complete = parts.day && parts.month && parts.year.length === 4;
  const invalid = complete && joinDmy(parts) === null;
  const box =
    "h-9 rounded-md border border-input bg-background px-2 text-center text-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && onEnter) {
      e.preventDefault();
      onEnter();
    }
  };
  const digits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);
  return (
    <div className={className}>
      <div className="flex items-center gap-1.5" role="group" aria-label={`${label} (day, month, year)`}>
        <input
          data-field={dataField}
          aria-label={`${label}, day`}
          inputMode="numeric"
          placeholder="DD"
          className={`${box} w-14`}
          value={parts.day}
          onChange={(e) => update({ day: digits(e.target.value, 2) })}
          onKeyDown={onKeyDown}
        />
        <span aria-hidden className="text-muted-foreground">/</span>
        <input
          aria-label={`${label}, month`}
          inputMode="numeric"
          placeholder="MM"
          className={`${box} w-14`}
          value={parts.month}
          onChange={(e) => update({ month: digits(e.target.value, 2) })}
          onKeyDown={onKeyDown}
        />
        <span aria-hidden className="text-muted-foreground">/</span>
        <input
          aria-label={`${label}, year`}
          inputMode="numeric"
          placeholder="YYYY"
          className={`${box} w-20`}
          value={parts.year}
          onChange={(e) => update({ year: digits(e.target.value, 4) })}
          onKeyDown={onKeyDown}
        />
      </div>
      {invalid ? (
        <p className="mt-1 text-xs text-destructive" role="alert">
          That date doesn't exist. Check the day and month.
        </p>
      ) : null}
    </div>
  );
}
