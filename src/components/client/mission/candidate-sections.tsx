import type { ReactNode } from "react";

/**
 * Screen 9 · Candidate deep view (spec 9E). With the client experience switch
 * on, today's seven tabs become one page of sections with chips that jump
 * down to each. These two components stand in for Tabs and TabsContent and
 * take the same props, so every tab's content (and every component inside
 * it) is reused unchanged and nothing is removed.
 */

/** Section order on the page (spec: Video · Why · Score · Evidence · Interview questions · Pay · Profile). */
export const SECTION_ORDER: Record<string, number> = {
  summary: 0,
  score: 1,
  evidence: 2,
  confirm: 3,
  interview: 4,
  facts: 5,
  profile: 6,
};

export const SECTION_LABEL: Record<string, string> = {
  summary: "Video and why",
  score: "Score",
  evidence: "Evidence",
  confirm: "To check",
  interview: "Interview questions",
  facts: "Pay and availability",
  profile: "Profile",
};

export const sectionAnchor = (value: string) => `cand-${value}`;

export function SectionsRoot(props: {
  id?: string;
  className?: string;
  children: ReactNode;
  // Accepted so the call site is the same as <Tabs>; sections ignore them.
  value?: string;
  onValueChange?: (v: string) => void;
}) {
  return (
    <div id={props.id} className={`${props.className ?? ""} flex flex-col gap-6`} data-candidate-sections="">
      {props.children}
    </div>
  );
}

export function SectionPanel(props: { value: string; id?: string; className?: string; children: ReactNode }) {
  const label = SECTION_LABEL[props.value] ?? props.value;
  return (
    <section
      id={props.id}
      aria-labelledby={`${sectionAnchor(props.value)}-title`}
      className="scroll-mt-24"
      style={{ order: SECTION_ORDER[props.value] ?? 99 }}
    >
      <span id={sectionAnchor(props.value)} className="block scroll-mt-28" aria-hidden="true" />
      <h2 id={`${sectionAnchor(props.value)}-title`} className="mc-eyebrow">
        {label}
      </h2>
      <div className={props.className}>{props.children}</div>
    </section>
  );
}

/** The chips row at the top: one per section shown, in page order. */
export function SectionChips({ values }: { values: string[] }) {
  const ordered = [...values].sort((a, b) => (SECTION_ORDER[a] ?? 99) - (SECTION_ORDER[b] ?? 99));
  return (
    <nav aria-label="Jump to a section" className="mc-chips -mx-1 flex gap-2 overflow-x-auto px-1 pb-1" style={{ order: -1 }}>
      {ordered.map((v) => (
        <a key={v} href={`#${sectionAnchor(v)}`} className="mc-chip">
          {SECTION_LABEL[v] ?? v}
        </a>
      ))}
    </nav>
  );
}
