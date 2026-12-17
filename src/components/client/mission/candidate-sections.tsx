import { createContext, useContext, type ReactNode } from "react";

/**
 * Screen 9 · Candidate deep view (spec 9E), with the client experience switch
 * on. Today's seven tabs are grouped into five (QA 17 Dec: one long page ran
 * 5,750px on desktop and 10,700px on a phone):
 *
 *   Overview   — video, fit, the three reasons they fit, the score
 *   Evidence   — must-have / preferred grid with quotes from the CV
 *   Interview  — ONE list: what to confirm, the question for it, copy guide
 *   Profile    — career, skills, education, languages, screening answers
 *   Pay and availability
 *
 * The page keeps calling these with today's panel values ("summary", "score",
 * "confirm", …) so every tab's content is reused unchanged; a panel shows when
 * its tab is the open one.
 */

export type CandidateTab = "overview" | "evidence" | "interview" | "profile" | "facts";

export const TAB_ORDER: CandidateTab[] = ["overview", "evidence", "interview", "profile", "facts"];

export const TAB_LABEL: Record<CandidateTab, string> = {
  overview: "Overview",
  evidence: "Evidence",
  interview: "Interview",
  profile: "Profile",
  facts: "Pay and availability",
};

/** Which tab each of today's panels lives in. */
export const TAB_OF_PANEL: Record<string, CandidateTab> = {
  summary: "overview",
  score: "overview",
  evidence: "evidence",
  confirm: "interview",
  interview: "interview",
  profile: "profile",
  facts: "facts",
};

/** The panel a tab opens on (the value the page's tab state holds). */
export const FIRST_PANEL: Record<CandidateTab, string> = {
  overview: "summary",
  evidence: "evidence",
  interview: "interview",
  profile: "profile",
  facts: "facts",
};

/** Order of panels inside a tab. */
export const SECTION_ORDER: Record<string, number> = {
  summary: 0,
  score: 1,
  evidence: 2,
  confirm: 3,
  interview: 4,
  profile: 5,
  facts: 6,
};

export const SECTION_LABEL: Record<string, string> = {
  summary: "Video and why",
  score: "Score",
  evidence: "Evidence",
  confirm: "To check",
  interview: "Interview",
  facts: "Pay and availability",
  profile: "Profile",
};

export const tabOf = (panel: string): CandidateTab => TAB_OF_PANEL[panel] ?? "overview";
export const tabHash = (tab: CandidateTab) => `#tab-${tab}`;
export const sectionAnchor = (value: string) => `cand-${value}`;

/** "#tab-interview" → "interview"; anything else → null. */
export function tabFromHash(hash: string): CandidateTab | null {
  const m = /^#tab-([a-z]+)$/.exec(hash);
  return m && (TAB_ORDER as string[]).includes(m[1]) ? (m[1] as CandidateTab) : null;
}

const ActiveTab = createContext<CandidateTab>("overview");

export function SectionsRoot(props: {
  id?: string;
  className?: string;
  children: ReactNode;
  /** The page's tab state: one of today's panel values. */
  value?: string;
  onValueChange?: (v: string) => void;
}) {
  return (
    <ActiveTab.Provider value={tabOf(props.value ?? "summary")}>
      <div id={props.id} className={`${props.className ?? ""} flex flex-col gap-6`} data-candidate-sections="">
        {props.children}
      </div>
    </ActiveTab.Provider>
  );
}

export function SectionPanel(props: {
  value: string;
  id?: string;
  className?: string;
  /** Overrides the panel's heading (e.g. "Why" when there is no video). */
  title?: string;
  children: ReactNode;
}) {
  const active = useContext(ActiveTab);
  const tab = tabOf(props.value);
  if (tab !== active) return null;
  const label = props.title ?? SECTION_LABEL[props.value] ?? props.value;
  return (
    <section
      id={props.id}
      role="tabpanel"
      aria-labelledby={`cand-tab-${tab}`}
      aria-label={label}
      className="scroll-mt-24 min-w-0"
      style={{ order: SECTION_ORDER[props.value] ?? 99 }}
      data-panel={props.value}
    >
      <span id={sectionAnchor(props.value)} className="block scroll-mt-28" aria-hidden="true" />
      <div className={props.className}>{props.children}</div>
    </section>
  );
}

/** The tabs row at the top: one per tab that has a panel, in tab order. */
export function SectionTabs({
  values,
  active,
  onSelect,
}: {
  /** Today's panel values that are shown for this candidate. */
  values: string[];
  /** The page's tab state (a panel value). */
  active: string;
  onSelect: (panel: string) => void;
}) {
  const present = new Set(values.map(tabOf));
  const tabs = TAB_ORDER.filter((t) => present.has(t));
  const current = tabOf(active);
  return (
    <div
      role="tablist"
      aria-label="Candidate"
      className="mc-tabs -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
      style={{ order: -1 }}
    >
      {tabs.map((t) => {
        const selected = t === current;
        return (
          <button
            key={t}
            id={`cand-tab-${t}`}
            type="button"
            role="tab"
            aria-selected={selected}
            data-active={selected ? "" : undefined}
            className="mc-chip mc-tab"
            onClick={() => {
              onSelect(FIRST_PANEL[t]);
              if (typeof window !== "undefined") {
                try {
                  window.history.replaceState(window.history.state, "", tabHash(t));
                } catch {
                  /* hash is a convenience only */
                }
              }
            }}
          >
            {TAB_LABEL[t]}
          </button>
        );
      })}
    </div>
  );
}
