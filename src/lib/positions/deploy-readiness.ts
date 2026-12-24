/**
 * One validate() for the role editor (QA round 3, spec 3 / ranked item 4).
 *
 * The readiness checklist, the editor's footer bar ("2 things before you
 * deploy" / "Ready to deploy") and Deploy's disabled state all read this one
 * list, so "Ready to deploy" shows only when Deploy will pass. Before, the
 * checklist said "Ready to deploy" while a "Pick one" question with one
 * choice blocked Deploy with a toast.
 *
 * Every item names the field its "Fix" opens (a data-field in the editor).
 * Items that also stop "Save this role" say so (blocksSave): the same rules
 * the save itself refuses on, so Save never fails with a toast either.
 * Pure; tested directly.
 */
import type { QualityGap } from "@/lib/requisition-schema";
import { choicesIssue } from "@/lib/positions/screening-editor";
import { gapFocusField, screeningMustHaveField, screeningWhyField } from "@/lib/positions/gap-field";

export type DeployItem = QualityGap & {
  /** The data-field "Fix" scrolls to and focuses. */
  field?: string;
  /** Save this role refuses on this too (not only Deploy). */
  blocksSave?: boolean;
};

export type ReadinessQuestion = {
  question: string;
  answer_type: string;
  options?: readonly unknown[] | null;
  must_have?: string | null;
  why_asked?: string | null;
};

/** The data-field of a "Pick one" question's "Add a choice" box. */
export const screeningChoicesField = (i: number) => `screening-choices-${i}`;
/** Anchors for the two notices above Save (their own suggested fixes). */
export const PROTECTED_NOTICE_FIELD = "protected-criteria-notice";
export const BUNDLED_NOTICE_FIELD = "compound-dealbreaker-notice";

/** A question shortened for a checklist line: "Which backend language…". */
export function shortQuestion(q: string, max = 40): string {
  const t = String(q ?? "").trim().replace(/\s+/g, " ");
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > 20 ? cut.slice(0, space) : cut).replace(/[\s,.;:?!]+$/, "")}…`;
}

const FIELD_STEP: Readonly<Record<string, number>> = {
  title: 1,
  must_have_skills: 2,
  budget_max: 3,
  decision_maker_email: 4,
  interview_stages: 4,
};

/** Quality gaps whose field a form error names too: one line, not two. */
const GAP_FOR_FIELD: Readonly<Record<string, string>> = {
  title: "title",
  must_have_skills: "must_haves",
};

export function validateRole(input: {
  /** assessJobQuality(...).blocking for the form as it is now. */
  qualityBlocking: readonly QualityGap[];
  /** roleRequiredness(...).errors: what a save refuses. */
  formErrors: Readonly<Record<string, string>>;
  questions: readonly ReadinessQuestion[];
  /** Criteria naming a protected attribute (findProtectedCriteriaInFields). */
  protectedCount: number;
  /** New or reworded dealbreakers that ask for two things at once. */
  bundledCount: number;
}): DeployItem[] {
  const items: DeployItem[] = [];
  const fields = new Set<string>();
  const push = (item: DeployItem) => {
    if (item.field && fields.has(item.field)) return;
    if (item.field) fields.add(item.field);
    items.push(item);
  };

  // What a save refuses, in the editor's order.
  for (const [field, message] of Object.entries(input.formErrors)) {
    const gap = input.qualityBlocking.find((g) => g.id === GAP_FOR_FIELD[field]);
    push({
      id: gap?.id ?? `field:${field}`,
      severity: "blocking",
      label: gap?.label ?? message,
      why: gap?.why ?? "",
      step: FIELD_STEP[field] ?? 1,
      field,
      blocksSave: true,
    });
  }

  // The checklist's own blockers. The screening one is replaced by a line
  // per question below, each with the exact box its Fix opens.
  for (const g of input.qualityBlocking) {
    if (g.id === "screening_mapping") continue;
    if (items.some((i) => i.id === g.id)) continue;
    push({ ...g, field: gapFocusField(g.id) ?? undefined });
  }

  input.questions.forEach((q, i) => {
    const name = `“${shortQuestion(q.question)}”`;
    if (choicesIssue({ answer_type: q.answer_type, options: q.options ?? [] })) {
      push({
        id: `screening_choices_${i}`,
        severity: "blocking",
        label: `${name} needs at least two choices`,
        why: "A “Pick one” question needs two or more answers to pick from.",
        step: 2,
        field: screeningChoicesField(i),
        blocksSave: true,
      });
    }
    if (!String(q.must_have ?? "").trim()) {
      push({
        id: `screening_must_have_${i}`,
        severity: "blocking",
        label: `${name} isn't linked to a must-have`,
        why: "Pick the must-have this question tests.",
        step: 2,
        field: screeningMustHaveField(i),
      });
    }
    if (!String(q.why_asked ?? "").trim()) {
      push({
        id: `screening_why_${i}`,
        severity: "blocking",
        label: `${name} needs a reason`,
        why: "One short line candidates read: why you ask it.",
        step: 2,
        field: screeningWhyField(i),
      });
    }
  });

  if (input.protectedCount > 0) {
    push({
      id: "protected_criteria",
      severity: "blocking",
      label: "Some criteria can't be used as written",
      why: "Use the suggested wording, or remove them.",
      field: PROTECTED_NOTICE_FIELD,
      blocksSave: true,
    });
  }
  if (input.bundledCount > 0) {
    push({
      id: "bundled_dealbreaker",
      severity: "blocking",
      label: "A dealbreaker asks for two things at once",
      why: "Split it, reword it, or keep it as an optional question.",
      field: BUNDLED_NOTICE_FIELD,
      blocksSave: true,
    });
  }
  return items;
}

/** What stops "Save this role" (a subset of validateRole). */
export function saveBlockers(items: readonly DeployItem[]): DeployItem[] {
  return items.filter((i) => i.blocksSave);
}

/** The footer bar's left line. */
export function deployBarLine(count: number, opts: { live?: boolean; dirty?: boolean } = {}): string {
  if (count === 0) return opts.live ? (opts.dirty ? "Unsaved changes" : "Nothing is missing") : "Ready to deploy";
  const things = count === 1 ? "1 thing" : `${count} things`;
  return opts.live ? `${things} to add to keep sourcing` : `${things} before you deploy`;
}

/**
 * Whether the footer bar shows at all (wave 5 live QA). A role past Deploy
 * with nothing missing and nothing to save had a bar that only said
 * "Nothing is missing" (the checklist says it already) over a disabled Save.
 * The bar shows when there is something to fix, something to save, a save
 * in flight, a note about a refused save, or a Deploy to press.
 */
export function deployBarShown(input: {
  count: number;
  canDeploy: boolean;
  dirty: boolean;
  busy?: boolean;
  note?: string | null;
}): boolean {
  return input.count > 0 || input.canDeploy || input.dirty || !!input.busy || !!input.note;
}
