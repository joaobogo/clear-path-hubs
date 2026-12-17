import { salaryLine, wordFor, type RadarRead } from "@/lib/client/intake-v2";

/**
 * Activation look only, top of "What we read": the brief laid out as cards,
 * each marked when Deep Search Radar filled it from the description. The
 * fields stay editable in place below; "Change" scrolls to the field.
 */
type CardKey = "mustHaves" | "niceToHaves" | "place" | "salary" | "level";

export function ReadBriefCards({
  read,
  found,
  onChange,
}: {
  read: RadarRead;
  /** Which cards hold values the reader filled and the client has not edited. */
  found: Partial<Record<CardKey, boolean>>;
  onChange: (target: CardKey) => void;
}) {
  const cards: { key: CardKey; title: string; body: string | string[] }[] = [
    { key: "mustHaves", title: "Must-haves", body: read.mustHaves.filter((t) => t.trim()) },
    { key: "niceToHaves", title: "Nice-to-haves", body: read.niceToHaves.filter((t) => t.trim()) },
    {
      key: "place",
      title: "Where",
      body: [wordFor(read.workModel), read.location?.trim() ?? ""].filter(Boolean).join(" · "),
    },
    { key: "salary", title: "Salary", body: salaryLine(read) },
    {
      key: "level",
      title: "Level and type",
      body: [read.seniority?.trim() ?? "", wordFor(read.employmentType)].filter(Boolean).join(" · "),
    },
  ];
  const any = cards.some((c) => (Array.isArray(c.body) ? c.body.length > 0 : !!c.body));
  if (!any) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-2" data-testid="read-brief-cards">
      {cards.map((c) => {
        const empty = Array.isArray(c.body) ? c.body.length === 0 : !c.body;
        return (
          <div
            key={c.key}
            className={`rounded-xl border bg-white p-4 ${c.key === "mustHaves" ? "sm:col-span-2" : ""} ${
              empty ? "border-dashed border-[color:var(--brand-navy)]/20" : "border-[color:var(--brand-navy)]/12"
            }`}
            data-card={c.key}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--brand-navy)]/70">
                {c.title}
              </p>
              <div className="flex items-center gap-2">
                {found[c.key] && !empty && (
                  <span className="rounded-full bg-[color:var(--brand-teal)]/12 px-2 py-0.5 text-[11px] font-medium text-[color:var(--brand-navy)]">
                    Found by Radar
                  </span>
                )}
                <button
                  type="button"
                  className="text-xs text-[color:var(--brand-navy)]/70 underline"
                  onClick={() => onChange(c.key)}
                >
                  {empty ? "Add" : "Change"}
                </button>
              </div>
            </div>
            {empty ? (
              <p className="mt-1 text-sm text-[color:var(--brand-navy)]/60">Not in the description.</p>
            ) : Array.isArray(c.body) ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {c.body.map((t, i) => (
                  <li key={`${t}-${i}`} className="rounded-full bg-[color:var(--brand-navy)]/6 px-2.5 py-1 text-xs">
                    {t}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm font-medium">{c.body}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
