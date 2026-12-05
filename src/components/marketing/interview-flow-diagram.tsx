import { useRevealOnView } from "@/lib/motion/use-motion";

/**
 * The structured interview in five moves, as a diagram for the scorecard
 * post. Finished state on the server, without script and under reduced
 * motion; the steps arrive one by one the first time it scrolls into view.
 */
const STEPS = [
  {
    when: "Before",
    title: "Agree the criteria",
    body: "4 to 6 job-related criteria, weighted, with anchors for 1, 3 and 5.",
  },
  {
    when: "Before",
    title: "Fix the questions",
    body: "One past-behaviour question per criterion, the same for every candidate.",
  },
  {
    when: "During",
    title: "Take notes, not scores",
    body: "Write down what the candidate did and the result, in their words.",
  },
  {
    when: "After",
    title: "Score alone",
    body: "Each interviewer scores against the anchors before any discussion.",
  },
  {
    when: "After",
    title: "Debrief on evidence",
    body: "Compare scores, discuss the gaps, then decide.",
  },
] as const;

export function InterviewFlowDiagram() {
  const { ref, state } = useRevealOnView<HTMLElement>({ threshold: 0.3, settleMs: 1600 });
  return (
    <figure
      ref={ref}
      data-run-reveal={state}
      className="not-prose my-10 rounded-2xl border border-[color:var(--rule)] p-5 sm:p-6"
    >
      <figcaption className="text-sm font-semibold text-[color:var(--ink)]">
        A structured interview in five moves
      </figcaption>
      <ol className="mt-5 grid gap-3 sm:grid-cols-5">
        {STEPS.map((s, i) => (
          <li
            key={s.title}
            className="reveal-item relative rounded-xl border border-[color:var(--rule)] bg-[color:var(--background)] p-3"
            style={{ ["--line-i" as string]: i }}
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[color:var(--blue-600)]">
              {i + 1} · {s.when}
            </p>
            <p className="mt-1.5 text-sm font-semibold leading-snug text-[color:var(--ink)]">
              {s.title}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[color:var(--slate)]">{s.body}</p>
          </li>
        ))}
      </ol>
    </figure>
  );
}
