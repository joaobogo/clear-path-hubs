import { Sparkles } from "lucide-react";
import { PREFILL_LABELS, PREFILL_STEP, type JdPrefill } from "@/lib/positions/jd-prefill";

/**
 * "Here is what we read from your job description": every field the reader
 * filled, laid out in the order of the wizard, each with a Change link to the
 * step that holds it. Shown once, right after New role → Read my job
 * description, above the wizard's last step.
 */
type Values = Partial<Record<keyof JdPrefill, unknown>>;

const ORDER: (keyof JdPrefill)[] = [
  "title",
  "seniority",
  "department",
  "employment_type",
  "work_model",
  "location",
  "budget_min",
  "target_start_date",
  "must_have_skills",
  "nice_to_have_skills",
  "trainable_skills",
  "description",
];

const WORDS: Record<string, string> = {
  full_time: "Full-time",
  part_time: "Part-time",
  contract: "Contract",
  temporary: "Temporary",
  internship: "Internship",
  remote: "Remote",
  hybrid: "Hybrid",
  onsite: "On-site",
};

function show(key: keyof JdPrefill, values: Values): string {
  const v = values[key];
  if (key === "budget_min") {
    const cur = String(values.currency ?? "");
    const per = String(values.budget_period ?? "year");
    return `${cur} ${values.budget_min ?? ""}–${values.budget_max ?? ""} per ${per}`.trim();
  }
  if (key === "description") {
    const chars = String(v ?? "").replace(/<[^>]*>/g, "").trim().length;
    return `${chars.toLocaleString("en-US")} characters, saved with the role`;
  }
  if (Array.isArray(v)) return v.join(" · ");
  const s = String(v ?? "");
  return WORDS[s] ?? s;
}

export function JdReadSummary({
  filled,
  values,
  onChange,
  onDismiss,
}: {
  filled: readonly (keyof JdPrefill)[];
  values: Values;
  onChange: (step: number) => void;
  onDismiss: () => void;
}) {
  const set = new Set(filled);
  // Salary shows as one row; its parts never show on their own.
  const rows = ORDER.filter((k) => set.has(k));
  if (rows.length === 0) return null;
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
            Read from your job description
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            We filled {rows.length} {rows.length === 1 ? "part" : "parts"} of the role. Check them, change
            anything that's off, then deploy.
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs text-muted-foreground hover:text-foreground hover:underline"
        >
          Hide
        </button>
      </div>
      <dl className="mt-3 divide-y divide-border/60 text-sm">
        {rows.map((k) => (
          <div key={k} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-1.5">
            <dt className="w-32 shrink-0 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {k === "budget_min" ? "Salary" : PREFILL_LABELS[k]}
            </dt>
            <dd className="min-w-0 flex-1 break-words">{show(k, values)}</dd>
            <button
              type="button"
              onClick={() => onChange(PREFILL_STEP[k])}
              className="text-xs text-primary hover:underline"
            >
              Change
            </button>
          </div>
        ))}
      </dl>
    </section>
  );
}
