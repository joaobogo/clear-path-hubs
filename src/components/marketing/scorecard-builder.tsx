import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { Plus, Printer, Trash2 } from "lucide-react";
import {
  RECOMMENDATIONS,
  SCALE,
  SCORECARD_TEMPLATES,
  WEIGHT_LABELS,
  weightedScore,
  type ScorecardCriterion,
} from "@/content/scorecard-templates";
import { cn } from "@/lib/utils";

/**
 * Interview scorecard builder: role → criteria → 1–5 anchored scale → print.
 *
 * Runs entirely in the browser. Nothing typed here is saved or sent. The
 * printed sheet is a read-only copy of the preview on the right, portalled to
 * <body> (print styles: .scorecard-print-root in run.css).
 */

const MAX_CRITERIA = 8;
const BLANK_ID = "blank";

function cloneCriteria(templateId: string): ScorecardCriterion[] {
  const t = SCORECARD_TEMPLATES.find((x) => x.id === templateId);
  if (!t) {
    return [
      {
        id: "c1",
        name: "",
        question: "",
        weight: 2,
        anchors: { 1: "", 3: "", 5: "" },
      },
    ];
  }
  return t.criteria.map((c) => ({ ...c, anchors: { ...c.anchors } }));
}

const FIELD =
  "w-full rounded-lg border border-[color:var(--rule)] bg-[color:var(--background)] px-3 py-2 text-sm text-[color:var(--ink)] placeholder:text-[color:var(--faint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-focus-ring)]";

export function ScorecardBuilder() {
  const uid = useId();
  const [templateId, setTemplateId] = useState<string>(SCORECARD_TEMPLATES[0]!.id);
  const [role, setRole] = useState<string>(SCORECARD_TEMPLATES[0]!.role);
  const [criteria, setCriteria] = useState<ScorecardCriterion[]>(() =>
    cloneCriteria(SCORECARD_TEMPLATES[0]!.id),
  );
  const [scores, setScores] = useState<Record<string, number | undefined>>({});
  const [nextId, setNextId] = useState(1);

  // The print copy is client-only: it is portalled to <body>.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  function chooseTemplate(id: string) {
    setTemplateId(id);
    const t = SCORECARD_TEMPLATES.find((x) => x.id === id);
    setRole(t ? t.role : "");
    setCriteria(cloneCriteria(id));
    setScores({});
  }

  function update(id: string, patch: Partial<ScorecardCriterion>) {
    setCriteria((list) => list.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  }

  function updateAnchor(id: string, level: 1 | 3 | 5, text: string) {
    setCriteria((list) =>
      list.map((c) => (c.id === id ? { ...c, anchors: { ...c.anchors, [level]: text } } : c)),
    );
  }

  function addCriterion() {
    if (criteria.length >= MAX_CRITERIA) return;
    const id = `new-${nextId}`;
    setNextId((n) => n + 1);
    setCriteria((list) => [
      ...list,
      { id, name: "", question: "", weight: 2, anchors: { 1: "", 3: "", 5: "" } },
    ]);
  }

  function removeCriterion(id: string) {
    setCriteria((list) => list.filter((c) => c.id !== id));
    setScores((s) => {
      const next = { ...s };
      delete next[id];
      return next;
    });
  }

  return (
    <div className="scorecard-builder not-prose my-10 rounded-2xl border border-[color:var(--rule)] bg-[color:var(--brand-mist)]/30 p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-lg font-semibold text-[color:var(--ink)]">Interview scorecard builder</p>
        <p className="text-xs text-[color:var(--faint)]">Nothing you type is saved or sent.</p>
      </div>

      <div className="mt-5 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Editor */}
        <div className="min-w-0 space-y-6">
          <fieldset>
            <legend className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--blue-600)]">
              1 · Role
            </legend>
            <div
              className="mt-3 flex flex-wrap gap-2"
              role="group"
              aria-label="Start from a template"
            >
              {[
                ...SCORECARD_TEMPLATES.map((t) => ({ id: t.id, label: t.label })),
                { id: BLANK_ID, label: "Blank" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={templateId === t.id}
                  onClick={() => chooseTemplate(t.id)}
                  className={cn(
                    "min-h-11 rounded-full border px-4 text-sm font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-focus-ring)]",
                    templateId === t.id
                      ? "border-[color:var(--blue-600)] bg-[color:var(--blue-600)] text-white"
                      : "border-[color:var(--rule)] bg-[color:var(--background)] text-[color:var(--ink)] hover:border-[color:var(--blue-600)]",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <label
              htmlFor={`${uid}-role`}
              className="mt-4 block text-sm font-medium text-[color:var(--ink)]"
            >
              Role title
            </label>
            <input
              id={`${uid}-role`}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. Customer Success Manager"
              className={cn(FIELD, "mt-1.5")}
            />
          </fieldset>

          <fieldset>
            <legend className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--blue-600)]">
              2 · Criteria and 3 · Anchors
            </legend>
            <p className="mt-2 text-sm text-[color:var(--slate)]">
              Four to six job-related criteria work best. Describe what a 1, 3 and 5 answer sounds
              like; 2 and 4 sit between them.
            </p>
            <ol className="mt-4 space-y-3">
              {criteria.map((c, i) => (
                <li key={c.id}>
                  <details
                    className="group rounded-xl border border-[color:var(--rule)] bg-[color:var(--background)]"
                    open={i === 0 || !c.name}
                  >
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 text-sm">
                      <span className="min-w-0 truncate font-semibold text-[color:var(--ink)]">
                        {i + 1}. {c.name || "New criterion"}
                      </span>
                      <span className="shrink-0 text-xs text-[color:var(--faint)]">
                        {WEIGHT_LABELS[c.weight]}
                      </span>
                    </summary>
                    <div className="space-y-3 border-t border-[color:var(--rule)] px-4 py-4">
                      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
                        <div>
                          <label
                            htmlFor={`${uid}-${c.id}-name`}
                            className="text-xs font-medium text-[color:var(--slate)]"
                          >
                            Criterion
                          </label>
                          <input
                            id={`${uid}-${c.id}-name`}
                            value={c.name}
                            onChange={(e) => update(c.id, { name: e.target.value })}
                            placeholder="e.g. Stakeholder management"
                            className={cn(FIELD, "mt-1")}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`${uid}-${c.id}-weight`}
                            className="text-xs font-medium text-[color:var(--slate)]"
                          >
                            Weight
                          </label>
                          <select
                            id={`${uid}-${c.id}-weight`}
                            value={c.weight}
                            onChange={(e) =>
                              update(c.id, { weight: Number(e.target.value) as 1 | 2 | 3 })
                            }
                            className={cn(FIELD, "mt-1 min-h-10")}
                          >
                            {([3, 2, 1] as const).map((w) => (
                              <option key={w} value={w}>
                                {WEIGHT_LABELS[w]} (×{w})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor={`${uid}-${c.id}-q`}
                          className="text-xs font-medium text-[color:var(--slate)]"
                        >
                          Question to ask
                        </label>
                        <textarea
                          id={`${uid}-${c.id}-q`}
                          value={c.question}
                          onChange={(e) => update(c.id, { question: e.target.value })}
                          rows={2}
                          placeholder="Ask for a specific past example: “Tell me about a time…”"
                          className={cn(FIELD, "mt-1 resize-y")}
                        />
                      </div>
                      {([1, 3, 5] as const).map((level) => (
                        <div key={level}>
                          <label
                            htmlFor={`${uid}-${c.id}-a${level}`}
                            className="text-xs font-medium text-[color:var(--slate)]"
                          >
                            A {level} answer sounds like
                          </label>
                          <textarea
                            id={`${uid}-${c.id}-a${level}`}
                            value={c.anchors[level]}
                            onChange={(e) => updateAnchor(c.id, level, e.target.value)}
                            rows={2}
                            className={cn(FIELD, "mt-1 resize-y")}
                          />
                        </div>
                      ))}
                      {criteria.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => removeCriterion(c.id)}
                          className="inline-flex min-h-11 items-center gap-1.5 text-sm text-[color:var(--slate)] hover:text-[color:var(--ink)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden /> Remove criterion
                        </button>
                      ) : null}
                    </div>
                  </details>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={addCriterion}
              disabled={criteria.length >= MAX_CRITERIA}
              className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-[color:var(--blue-600)] hover:bg-[color:var(--blue-50)] disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden /> Add a criterion
              {criteria.length >= MAX_CRITERIA ? ` (limit ${MAX_CRITERIA})` : ""}
            </button>
          </fieldset>

          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[color:var(--blue-600)]">
              4 · Print or save as PDF
            </p>
            <p className="mt-2 text-sm text-[color:var(--slate)]">
              Prints the scorecard on the right, one per interviewer. In the print dialog, choose
              “Save as PDF” to keep a file.
            </p>
            <button
              type="button"
              onClick={() => window.print()}
              className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-[color:var(--blue-600)] px-5 text-sm font-semibold text-white hover:bg-[color:var(--blue-700,var(--blue-600))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-focus-ring)]"
            >
              <Printer className="h-4 w-4" aria-hidden /> Print scorecard
            </button>
          </div>
        </div>

        {/* Live sheet: this is what prints */}
        <div className="min-w-0">
          <ScorecardSheet
            role={role}
            criteria={criteria}
            scores={scores}
            onScore={(id, score) => setScores((prev) => ({ ...prev, [id]: score }))}
          />
          {mounted
            ? createPortal(
                <div className="scorecard-print-root" aria-hidden>
                  <ScorecardSheet role={role} criteria={criteria} scores={scores} />
                </div>,
                document.body,
              )
            : null}
        </div>
      </div>
    </div>
  );
}

/**
 * The scorecard itself. The builder shows it live (with onScore); a read-only
 * copy is portalled to <body> so print can hide everything else with
 * display:none and the sheet prints on its own pages.
 */
function ScorecardSheet({
  role,
  criteria,
  scores,
  onScore,
}: {
  role: string;
  criteria: ScorecardCriterion[];
  scores: Record<string, number | undefined>;
  onScore?: (id: string, score: number | undefined) => void;
}) {
  const total = weightedScore(criteria, scores);
  const scored = criteria.filter((c) => scores[c.id] !== undefined).length;
  return (
    <article
      className="scorecard-sheet rounded-xl border border-[color:var(--rule)] bg-white p-5 text-[color:var(--ink)] shadow-sm sm:p-6"
      aria-label={onScore ? "Scorecard preview" : undefined}
    >
      <header className="border-b border-[color:var(--rule)] pb-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--faint)]">
          Interview scorecard
        </p>
        <p className="mt-1 text-xl font-semibold">{role || "Role title"}</p>
        <dl className="mt-3 grid grid-cols-3 gap-3 text-xs text-[color:var(--slate)]">
          {["Candidate", "Interviewer", "Date"].map((f) => (
            <div key={f}>
              <dt>{f}</dt>
              <dd className="mt-3 border-b border-[color:var(--rule)]" />
            </div>
          ))}
        </dl>
      </header>

      <ol className="divide-y divide-[color:var(--rule)]">
        {criteria.map((c, i) => (
          <li key={c.id} className="scorecard-row py-4">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-semibold">
                {i + 1}. {c.name || "Criterion"}
              </p>
              <p className="shrink-0 text-[11px] text-[color:var(--faint)]">
                {WEIGHT_LABELS[c.weight]} ×{c.weight}
              </p>
            </div>
            {c.question ? (
              <p className="mt-1 text-xs italic text-[color:var(--slate)]">Ask: {c.question}</p>
            ) : null}
            <div className="mt-2 grid grid-cols-3 gap-2 text-[11px] leading-snug text-[color:var(--slate)]">
              {([1, 3, 5] as const).map((level) => (
                <p key={level}>
                  <span className="font-semibold text-[color:var(--ink)]">{level}</span>{" "}
                  {c.anchors[level] || "—"}
                </p>
              ))}
            </div>
            <div
              className="mt-3 flex items-center gap-1.5"
              role={onScore ? "radiogroup" : undefined}
              aria-label={onScore ? `Score for ${c.name || `criterion ${i + 1}`}` : undefined}
            >
              {SCALE.map((s) => {
                const on = scores[c.id] === s.score;
                const box = cn(
                  "scorecard-box h-9 w-9 rounded-md border text-sm font-semibold tabular-nums",
                  on
                    ? "border-[color:var(--blue-600)] bg-[color:var(--blue-600)] text-white"
                    : "border-[color:var(--rule)] text-[color:var(--slate)]",
                );
                // The print copy uses plain boxes: site print styles hide buttons.
                if (!onScore) {
                  return (
                    <span
                      key={s.score}
                      data-on={on}
                      className={cn(box, "inline-flex items-center justify-center")}
                    >
                      {s.score}
                    </span>
                  );
                }
                return (
                  <button
                    key={s.score}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    title={`${s.score}: ${s.label}`}
                    onClick={() => onScore(c.id, on ? undefined : s.score)}
                    className={cn(
                      box,
                      "transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--brand-focus-ring)]",
                      !on && "hover:border-[color:var(--blue-600)]",
                    )}
                  >
                    {s.score}
                  </button>
                );
              })}
              <span className="ml-2 flex-1 border-b border-dashed border-[color:var(--rule)] pb-1 text-[11px] text-[color:var(--faint)]">
                Evidence:
              </span>
            </div>
          </li>
        ))}
      </ol>

      <footer className="border-t border-[color:var(--rule)] pt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="text-sm font-semibold">Weighted score</p>
          <p
            className="text-2xl font-semibold tabular-nums text-[color:var(--blue-600)]"
            aria-live={onScore ? "polite" : undefined}
          >
            {total === null ? "–" : total.toFixed(1)}
            <span className="text-sm text-[color:var(--faint)]"> / 5</span>
          </p>
        </div>
        <p className="mt-1 text-[11px] text-[color:var(--faint)]">
          {total === null
            ? `Click a score on each criterion to see the weighted total (${scored} of ${criteria.length} scored).`
            : "Sum of score × weight, divided by the sum of the weights."}
        </p>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <span className="font-semibold">Recommendation:</span>
          {RECOMMENDATIONS.map((r) => (
            <span key={r} className="inline-flex items-center gap-1 text-[color:var(--slate)]">
              <span
                aria-hidden
                className="inline-block h-3 w-3 rounded-sm border border-[color:var(--slate)]"
              />
              {r}
            </span>
          ))}
        </div>
        <p className="mt-4 text-[11px] text-[color:var(--faint)]">
          Score each answer on its own evidence, before you discuss the candidate with anyone else.
          Leave out anything that is not about the job.
        </p>
      </footer>
    </article>
  );
}
