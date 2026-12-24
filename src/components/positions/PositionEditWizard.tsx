// Wizard-style position editor UI, shared by admin and client edit routes.
// Three steps: Requisition → Candidate profile & gates → Locations.
// Job-post personalisation lives on the publish flow, not here.
import { RadarGuide } from "@/components/client/mission/radar-guide";
import { DEPLOY_LABEL, DEPLOY_PROGRESS, WIZARD_RADAR_LINES, radarLine } from "@/lib/client/intake-v2";
import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  SCREENING_MAX_QUESTIONS,
  screeningTopicIssue,
  SCREENING_MAX_REQUIRED,
  countRequired,
} from "@/lib/screening-limits";
import { toast } from "sonner";
import { useClearResolvedErrors } from "@/lib/use-live-errors";
import { toastError } from "@/lib/toast-error";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useBlocker, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown, Trash2 } from "lucide-react";
import {
  savePositionEdit,
  type PositionEditInitial,
  type ScreeningInput,
} from "@/lib/position-edit.functions";
import { checkRequisitionDuplicate } from "@/lib/requisition.functions";
import { setPositionLifecycle } from "@/lib/position-lifecycle.functions";

import { RequisitionEditor } from "@/components/positions/RequisitionEditor";
import { RoleEditorLifecycleActions } from "@/components/positions/RoleEditorLifecycleActions";
import {
  INCOMPLETE_ROLE_SAVE_MESSAGE,
  canSaveLoadedRole,
  formAfterReload,
} from "@/lib/positions/editor-baseline";
import { computeClientRoleStatus } from "@/lib/client-role-status";
import {
  parseStoredRoleDraft,
  roleDraftStorageKey,
  shouldOfferStoredRoleDraft,
} from "@/lib/positions/local-role-draft";
import { JobQualityPanel } from "@/components/positions/JobQualityPanel";
import { ProtectedCriteriaNotice } from "@/components/positions/ProtectedCriteriaNotice";
import { CompoundDealbreakerNotice } from "@/components/positions/CompoundDealbreakerNotice";
import { roleFormCriteriaFields } from "@/lib/positions/protected-criteria-fields";
import {
  applyDealbreakerSplit,
  findCompoundDealbreakers,
  keepAsOptionalQuestion,
  type CompoundDealbreakerFinding,
} from "@/lib/positions/compound-dealbreaker";
import {
  findProtectedCriteriaInFields,
  type CriteriaFieldFinding,
} from "@/lib/scoring/protected-attributes";
import { formatOnThisDevice } from "@/lib/positions/device-time";
import { useDetailCrumb } from "@/lib/workspace/crumb-label";
import type { QualityInput } from "@/lib/requisition-schema";
import {
  editableFieldNames,
  fieldHint,
  fieldLabel,
  fieldOptions,
} from "@/lib/positions/field-registry";
import { RichTextInput } from "@/components/ui/rich-text-input";
import { ROLE_FIELD_STEP, roleRequiredness } from "@/lib/positions/role-form";
import {
  COMPENSATION_HONEST_LINE,
  COMP_EQUITY,
  COMP_EQUITY_LABELS,
  COMP_PERIOD_LABELS,
  COMP_PERIODS,
  DEFAULT_INTERVIEW_STAGE_TEMPLATE,
  INTERVIEW_PROCESS_WHY_IT_MATTERS,
  INTERVIEW_STAGE_FORMATS,
  INTERVIEW_STAGE_FORMAT_LABELS,
  MAX_INTERVIEW_STAGES,
  REQUIREMENT_TAG_EFFECTS,
  REQUIREMENT_TAG_LABELS,
  SPONSORSHIP_OPTIONS,
  SPONSORSHIP_WHY_IT_MATTERS,
  TIMEZONE_BANDS,
  WORK_MODELS,
  WORK_MODEL_LABELS,
  type InterviewStageFormat,
} from "@/lib/express-intake-schema";
import { DEAL_BREAKER_WHY_IT_MATTERS } from "@/lib/client-deal-breakers";
import { stripInlineMarkup } from "@/lib/marketing/inline-format";
import {
  applyJdPrefill,
  jdTitleMismatch,
  prefillFromRead,
  takeJdPrefill,
  type JdPrefill,
} from "@/lib/positions/jd-prefill";
import { JD_INTERACTIVE_TIMEOUT_MS, requestJdParse } from "@/lib/jd-parse-client";
import { briefHintLine } from "@/lib/positions/brief-hint";
import { trackRoleDeployed } from "@/lib/tracking/pixels";
import { JdReadSummary } from "@/components/positions/jd-read-summary";
import { buildRoleSavePayload } from "@/lib/positions/role-save-payload";
import { INLINE_FOCUS_FIELD, inlineAckLine, toInlineValues } from "@/lib/positions/role-inline-edit";
import type { InlineSave } from "@/components/positions/role-inline-edit";
import { revealField } from "@/lib/positions/reveal-field";
import { gapFocusField, screeningMustHaveField, screeningWhyField } from "@/lib/positions/gap-field";
import { answerTypeChoices, choicesIssue, cleanChoices, unmappedQuestionsLine } from "@/lib/positions/screening-editor";
import { DayMonthYearInput } from "@/components/positions/day-month-year-input";
import { EditorStatusBadge } from "@/components/client/mission/editor-status-badge";
import { EditorDeployBar } from "@/components/client/mission/editor-deploy-bar";
import { MustHaveCombobox } from "@/components/positions/must-have-combobox";
import { assessJobQuality } from "@/lib/requisition-schema";
import {
  BUNDLED_NOTICE_FIELD,
  PROTECTED_NOTICE_FIELD,
  deployBarLine,
  deployBarShown,
  saveBlockers,
  screeningChoicesField,
  validateRole,
  type DeployItem,
} from "@/lib/positions/deploy-readiness";
import { fixField } from "@/lib/positions/fix-scroll";

/**
 * The intake's own sections, in its own order and words: the edit screen is
 * the saved intake, reopened. Step 4 ends with the optional structured
 * locations and scoring priorities.
 */
const STEPS = [
  { id: 1, label: "The role" },
  { id: 2, label: "Who you need" },
  { id: 3, label: "Practicalities" },
  { id: 4, label: "Process and confirm" },
];
const LAST_STEP = STEPS.length;

const DISQUALIFIER_OPTIONS = [
  "Compensation above budget",
  "No degree or certification",
  "No distributed/remote experience",
  "No relevant industry experience",
  "No work authorisation",
  "Overqualified for the level",
  "Weak communication skills",
  "Currently at a competitor",
] as const;

const COMPANY_TYPE_OPTIONS = [
  "Startups (Seed - Series B)",
  "Growth-stage (Series C+)",
  "Public / Enterprise",
  "Big Tech (FAANG)",
  "Consulting firms",
  "Agencies",
  "Non-profit",
  "Government",
] as const;

type State = Omit<PositionEditInitial, "organization_id" | "organization_name" | "status">;
/** An in-place save from the summary: the form it changed, saved without leaving. */
type SaveVars = { form?: State; quiet?: boolean };

/** The loaded role plus two record dates the editor reads but never edits. */
type WizardInitial = PositionEditInitial & {
  updated_at?: string | null;
  submitted_at?: string | null;
  approved_at?: string | null;
};

function initialState(initial: WizardInitial): State {
  const {
    organization_id: _o,
    organization_name: _n,
    status: _s,
    updated_at: _u,
    submitted_at: _sa,
    approved_at: _aa,
    ...rest
  } = initial;
  return { ...rest };
}

/**
 * The blocking errors for one step. The rules are roleRequiredness() — the
 * same function the save handler runs — so the screen and the server can
 * never disagree. Time zone, city, work model, seniority, employment type and
 * headcount are never required to save.
 */
function validateStep(step: number, s: State): Record<string, string> {
  const { errors } = roleRequiredness({ ...s, description: stripInlineMarkup(s.description) });
  const out: Record<string, string> = {};
  for (const [field, message] of Object.entries(errors)) {
    if ((ROLE_FIELD_STEP[field] ?? 1) === step) out[field] = message;
  }
  return out;
}

function allErrors(s: State): Record<string, string> {
  return roleRequiredness({ ...s, description: stripInlineMarkup(s.description) }).errors;
}

export function PositionEditWizard({
  initial,
  returnTo,
  invalidateKeys,
  audience,
  initialStep,
  mode = "edit",
  submittedTo,
  radarGuide = false,
}: {
  initial: WizardInitial;
  returnTo: string;
  invalidateKeys: readonly (readonly unknown[])[];
  audience: "admin" | "client";
  initialStep?: number;
  /** "create" when the client has just started this role, so the screen is titled "New role". */
  mode?: "create" | "edit";
  /**
   * Where to go after "Submit for review" succeeds. Defaults to returnTo.
   * The client experience switch sends a submitted role to its launch
   * sequence (spec 9C); with the switch off it is unset.
   */
  submittedTo?: string;
  /**
   * Client experience switch (Phase 5 · Screen 3): Deep Search Radar beside
   * the form with one sentence per step, and "Deploy the agents" as the final
   * button. Presentation only: the same steps, saves and submit run.
   */
  radarGuide?: boolean;
}) {

  const navigate = useNavigate();
  const qc = useQueryClient();
  // Which fields this role may edit is a schema fact, not a form decision.
  const editable = useMemo(() => new Set(editableFieldNames(audience)), [audience]);
  const shows = (name: string) => editable.has(name);
  const save = useServerFn(savePositionEdit);

  const [step, setStep] = useState(() =>
    initialStep && initialStep >= 1 && initialStep <= LAST_STEP ? initialStep : 1,
  );
  const [state, setState] = useState<State>(() => initialState(initial));
  // The role this form was seeded from. When the route hands over a newly
  // loaded role (it reloads after Restore), an untouched form follows it, and
  // "unsaved changes" is always measured against the role the form shows:
  // before, the fields came from the first object and the comparison from the
  // latest one, so the editor could show empty fields that read as edited.
  const [loaded, setLoaded] = useState<WizardInitial>(initial);
  if (loaded !== initial) {
    setLoaded(initial);
    setState((cur) =>
      formAfterReload({
        form: cur,
        previousBaseline: initialState(loaded),
        nextBaseline: initialState(initial),
      }),
    );
  }

  // Publish the role title so the workspace breadcrumb resolves from the record
  // instead of falling back to an entity-type literal while loading.
  useDetailCrumb(initial.title ?? null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  // Bumped on every submit attempt so focus only jumps then, never while typing.
  const [focusToken, setFocusToken] = useState(0);
  const [qDraft, setQDraft] = useState("");
  const [qTopicError, setQTopicError] = useState<string | null>(null);
  const [reqDirty, setReqDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const draftKey = roleDraftStorageKey(initial.id);
  const baseline = useMemo(() => JSON.stringify(initialState(loaded)), [loaded]);
  // The form as last saved in place from the summary: equal to it is not
  // "unsaved", so leaving after an in-place save does not ask.
  const [quietSavedSnapshot, setQuietSavedSnapshot] = useState<string | null>(null);
  const stateJson = JSON.stringify(state);
  const contentDirty = stateJson !== baseline && stateJson !== quietSavedSnapshot;
  const dirty = contentDirty || reqDirty;
  // Set once a save or a submit has succeeded and this screen is about to be
  // left on purpose. The baseline above is the record as it was loaded, so the
  // form still reads as "dirty" after a successful save; without this, the
  // navigation that follows "Deploy sourcing agents" (or "Save this role")
  // asked "Leave without saving?" about work that had just been saved
  // (QA 18 Dec, finding 2).
  const leavingSavedRef = useRef(false);
  // True while the submit runs its save first: that save must not navigate
  // back to returnTo on its own, the submit decides where to go.
  const savingForSubmitRef = useRef(false);
  // The form as last saved in this visit. The browser copy of unsaved edits is
  // never rewritten for it: a save cleared that copy, and rewriting it brought
  // back "An unsaved draft of this job was found" on a role just saved.
  const savedSnapshotRef = useRef<string | null>(null);

  // --- Draft saving: local, per position, restored on return ---------------
  const [draftFound, setDraftFound] = useState<State | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (!raw) return;
      const draft = parseStoredRoleDraft<State>(raw);
      // Offered only for edits that were never saved: not when the copy
      // matches the role, and not when the role was saved after it.
      if (
        shouldOfferStoredRoleDraft({
          draft,
          saved: initialState(initial),
          roleUpdatedAt: initial.updated_at ?? null,
        })
      ) {
        setDraftFound(draft!.state);
        setSavedAt(draft!.savedAt);
      } else {
        window.localStorage.removeItem(draftKey);
      }
    } catch {
      /* ignore malformed drafts and unavailable storage */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  useEffect(() => {
    if (typeof window === "undefined" || !contentDirty) return;
    if (leavingSavedRef.current) return;
    if (savedSnapshotRef.current !== null && savedSnapshotRef.current === JSON.stringify(state)) {
      return;
    }
    const t = window.setTimeout(() => {
      window.localStorage.setItem(draftKey, JSON.stringify({ savedAt: Date.now(), state }));
      setSavedAt(Date.now());
    }, 800);
    return () => window.clearTimeout(t);
  }, [state, contentDirty, draftKey]);

  // --- Warn before leaving unsaved work ------------------------------------
  useEffect(() => {
    if (typeof window === "undefined" || !dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      if (leavingSavedRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  // --- Duplicate requisition detection (debounced) -------------------------
  const checkDup = useServerFn(checkRequisitionDuplicate);
  const [dupWarning, setDupWarning] = useState<
    { id: string; title: string; department: string; status: string; reference_code: string }[]
  >([]);
  useEffect(() => {
    if (!state.title.trim()) {
      setDupWarning([]);
      return;
    }
    const t = window.setTimeout(async () => {
      try {
        const res = await checkDup({
          data: {
            organization_id: initial.organization_id,
            title: state.title,
            department: state.department ?? "",
            reference_code: "",
            exclude_id: initial.id,
          },
        });
        setDupWarning(res.duplicate ? res.matches : []);
      } catch {
        setDupWarning([]);
      }
    }, 600);
    return () => window.clearTimeout(t);
  }, [state.title, state.department, initial.organization_id, initial.id, checkDup]);

  useBlocker({
    shouldBlockFn: () =>
      !leavingSavedRef.current &&
      dirty &&
      !window.confirm("You have unsaved changes to this job. Leave without saving?"),
    enableBeforeUnload: () => dirty && !leavingSavedRef.current,
  });

  const set = <K extends keyof State>(k: K, v: State[K]) =>
    setState((s) => ({ ...s, [k]: v }));

  // --- Filled from a job description (New role → Read my job description) --
  // Read once on arrival; only empty fields are filled, nothing is overwritten.
  const [jdFilled, setJdFilled] = useState<(keyof JdPrefill)[] | null>(null);
  // The title the description is for, when it clearly differs from the typed
  // one ("Ops Manager" typed, a Senior Data Engineer description pasted). It
  // is offered in the summary, never applied on its own (QA 18 Dec, finding 4).
  const [jdTitleOffer, setJdTitleOffer] = useState<string | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const prefill = takeJdPrefill(initial.id);
    if (!prefill) return;
    const base = initialState(initial);
    const applied = applyJdPrefill(base as unknown as Record<string, unknown>, prefill);
    const offer = jdTitleMismatch(
      (applied.state as unknown as State).title,
      prefill.read_title ?? prefill.title,
    );
    if (offer) setJdTitleOffer(offer);
    if (applied.filled.length === 0) return;
    // New role already read this description: the step-1 paste reader must
    // not read it a second time ("Reading your job description…" for 20 s+,
    // QA 18 Dec finding 1a).
    const handedOver = stripInlineMarkup((applied.state as unknown as State).description ?? "").trim();
    readJdText.current = handedOver;
    lastJdLen.current = handedOver.length;
    setState(applied.state as unknown as State);
    setJdFilled(applied.filled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial.id]);

  // A description pasted into step 1 is read at once and fills whatever is
  // still empty (seniority, salary, must-haves, location…), as on the intake.
  // Only a big jump counts — a paste, not typing — and each text is read once.
  const [jdReading, setJdReading] = useState(false);
  const lastJdLen = useRef<number>(stripInlineMarkup(initial.description ?? "").trim().length);
  const readJdText = useRef<string>("");
  const unmounted = useRef(new AbortController());
  useEffect(() => {
    if (audience !== "client") return;
    const plain = stripInlineMarkup(state.description ?? "").trim();
    const jump = plain.length - lastJdLen.current;
    lastJdLen.current = plain.length;
    if (jump < 200 || plain.length < 200 || readJdText.current === plain) return;
    readJdText.current = plain;
    setJdReading(true);
    void (async () => {
      // Not aborted when the text changes again: typing on after a paste must
      // not cancel the read of what was pasted. Only fills empty fields.
      const outcome = await requestJdParse(
        { roleTitle: state.title, jobDescriptionText: plain },
        { signal: unmounted.current.signal, timeoutMs: JD_INTERACTIVE_TIMEOUT_MS },
      );
      if (outcome.kind === "aborted") return;
      // The model's answer, then the instant read and the plain facts for
      // whatever it left empty (or all of it, when it failed or timed out).
      const prefill = prefillFromRead(
        outcome.kind === "ok"
          ? { blueprint: outcome.data.blueprint, requirements: outcome.data.suggestions }
          : null,
        plain,
        { title: state.title, keepDescription: false },
      );
      setState((cur) => {
        const applied = applyJdPrefill(cur as unknown as Record<string, unknown>, prefill);
        if (applied.filled.length > 0) {
          setJdFilled((prev) => Array.from(new Set([...(prev ?? []), ...applied.filled])));
        }
        // A typed title is kept; a description for another role is pointed out.
        setJdTitleOffer(jdTitleMismatch(cur.title, prefill.title));
        return applied.state as unknown as State;
      });
      setJdReading(false);
    })().catch(() => setJdReading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.description]);
  useEffect(() => {
    const ctl = unmounted.current;
    return () => ctl.abort();
  }, []);

  // --- Edit in place on the summary (test report 18 Dec) -------------------
  // With the Radar look on, the summary above the form edits each value where
  // it is and stays on every visit; the steps below are "Advanced settings".
  const quickEdit = !!radarGuide && audience === "client";
  const [summaryHidden, setSummaryHidden] = useState(false);
  // Deep Search Radar's answer to the last in-place save ("Got it — Senior,
  // hybrid, Lisbon"), until the step changes.
  const [radarAck, setRadarAck] = useState<string | null>(null);
  useEffect(() => setRadarAck(null), [step]);
  // "Change" on a value that opens the full form: go to its step, then scroll
  // to and focus that exact control (before, the step changed far below and
  // nothing visible happened).
  const [focusRequest, setFocusRequest] = useState<{ field: string; n: number; fix?: boolean } | null>(
    null,
  );
  // fix: the checklist's or the footer bar's "Fix" (QA round 3, spec 3):
  // the field is scrolled to 96px from the top and ringed for a second.
  const openInForm = (n: number | undefined, field: string, fix = false) => {
    if (n) setStep(n);
    setFocusRequest((cur) => ({ field, n: (cur?.n ?? 0) + 1, fix }));
  };
  // The cursor goes into the field without a page jump: it is focused with
  // preventScroll, and the page only moves (by the least amount) when the
  // field is out of sight (test report 18 Dec). A field inside a folded
  // section is looked for again for a few frames while the section opens.
  useEffect(() => {
    if (!focusRequest || typeof document === "undefined") return;
    let tries = 0;
    let t = 0;
    const attempt = () => {
      const direct = document.querySelector<HTMLElement>(`[data-field="${focusRequest.field}"]`);
      const anchor = document.querySelector<HTMLElement>(`[data-field-anchor="${focusRequest.field}"]`);
      const target =
        direct ??
        anchor?.querySelector<HTMLElement>("input, textarea, [contenteditable='true'], button, select") ??
        anchor;
      if (!target) {
        if (tries++ < 10) t = window.setTimeout(attempt, 50);
        return;
      }
      if (focusRequest.fix) fixField(target);
      else revealField(target);
    };
    // A Fix may open a folded section first: measure once it has opened.
    t = window.setTimeout(attempt, focusRequest.fix ? 200 : 60);
    return () => window.clearTimeout(t);
  }, [focusRequest]);
  // Folded sections a "Fix" or "Change" opens: the screening questions.
  const screeningOpenSignal =
    focusRequest && focusRequest.field.startsWith("screening-") ? focusRequest.n : 0;
  const inlineSave: InlineSave = async (key, patch) => {
    const next = { ...state, ...(patch as Partial<State>) } as State;
    setState(next);
    setRadarAck(inlineAckLine(key, toInlineValues(next as unknown as Record<string, unknown>)));
    // The role can only be written once it has what every save needs; until
    // then the change stays in the form and is saved with the role.
    if (Object.keys(allErrors(next)).length > 0 || !canSaveLoadedRole(loaded, next.id)) return "kept";
    await saveMutation.mutateAsync({ form: next, quiet: true });
    return "saved";
  };

  const toggleIn = (key: keyof State, opt: string) => {
    const arr = state[key] as string[];
    const next = arr.includes(opt) ? arr.filter((x) => x !== opt) : [...arr, opt];
    set(key, next as State[typeof key]);
  };

  const next = () => {
    setAsked(true);
    const e = validateStep(step, state);
    setErrors(e);
    setFocusToken((n) => n + 1);
    if (Object.keys(e).length === 0) setStep((n) => Math.min(LAST_STEP, n + 1));
  };
  const back = () => setStep((n) => Math.max(1, n - 1));
  // Has the client asked to move on yet? Until then a new role's checklist is
  // neutral, not a red "missing" box.
  const [asked, setAsked] = useState(false);

  // Criteria that state a protected attribute (nationality, age, gender, ...).
  // The server refuses the save with the same findings; here each one is
  // shown with a suggested rewrite the person applies with one click.
  const protectedFindings = useMemo(
    () => findProtectedCriteriaInFields(roleFormCriteriaFields(state), { roleTitle: state.title }),
    [state],
  );
  const applyProtectedRewrite = (f: CriteriaFieldFinding) => {
    const i = f.index ?? -1;
    if (f.field === "screening_questions" && i >= 0) {
      const qs = [...state.screening_questions];
      if (!qs[i]) return;
      if (f.replacement) qs[i] = { ...qs[i]!, question: f.replacement };
      else qs.splice(i, 1);
      set("screening_questions", qs);
      return;
    }
    if (f.index === undefined) {
      // A posting-copy field: the whole text takes the suggested wording.
      const textKey = f.field as "languages" | "company_intro" | "benefits" | "travel" | "work_authorization_note";
      if (typeof state[textKey] === "string") set(textKey, f.replacement as State[typeof textKey]);
      return;
    }
    const key = f.field as "must_have_skills" | "nice_to_have_skills" | "trainable_skills" | "disqualifier_tags";
    if (!Array.isArray(state[key])) return;
    const list = [...(state[key] as string[])];
    if (f.replacement) list[i] = f.replacement;
    else list.splice(i, 1);
    set(key, list as State[typeof key]);
  };

  // Dealbreakers that ask for two requirements at once. Every one is shown
  // with its split; only a new or reworded one blocks the save (the server
  // applies the same rule against what was stored).
  const bundledDealbreakers = useMemo(
    () => findCompoundDealbreakers(state.screening_questions),
    [state.screening_questions],
  );
  const blockingBundled = useMemo(
    () => findCompoundDealbreakers(state.screening_questions, { stored: initial.screening_questions }),
    [state.screening_questions, initial.screening_questions],
  );
  const splitDealbreaker = (f: CompoundDealbreakerFinding) =>
    applyDealbreakerSplit(state.screening_questions, f);

  const saveMutation = useMutation({
    // vars.form: an in-place edit on the summary saves the form it just
    // changed (state is not updated yet in this render). vars.quiet: that save
    // stays on this screen, with its own "Saved" tick instead of a toast.
    mutationFn: async (input: SaveVars | void) => {
      const vars: SaveVars = input || {};
      const form = vars.form ?? state;
      // Never send a form whose loaded role is incomplete: it would overwrite
      // the saved brief with empty fields.
      if (!canSaveLoadedRole(loaded, form.id)) throw new Error(INCOMPLETE_ROLE_SAVE_MESSAGE);
      const findings = vars.form
        ? findProtectedCriteriaInFields(roleFormCriteriaFields(form), { roleTitle: form.title })
        : protectedFindings;
      if (findings.length > 0) {
        throw new Error(
          "Some criteria can't be used as written. Use the suggested wording shown above the Save button, or remove them.",
        );
      }
      if (blockingBundled.length > 0) {
        throw new Error(
          "A dealbreaker asks for two requirements at once. Split or reword it, or keep it as an optional question, using the notice above the Save button.",
        );
      }
      // A "Pick one" question needs its choices (test report 18 Dec).
      const choiceProblem = form.screening_questions.map((q) => choicesIssue(q)).find(Boolean);
      if (choiceProblem) throw new Error(choiceProblem);
      const all = allErrors(form);
      if (Object.keys(all).length > 0) {
        setErrors(all);
        setFocusToken((n) => n + 1);
        const first = Object.keys(all)[0];
        setStep(ROLE_FIELD_STEP[first] ?? 1);
        throw new Error(Object.values(all)[0] ?? "Please fix the highlighted fields");
      }
      return save({ data: buildRoleSavePayload(form, initial.location) as never });
    },
    onSuccess: async (
      res: { analysis?: string; rescore?: { queued: number; changed: boolean } | null } | undefined,
      input,
    ) => {
      const queued = res?.rescore?.queued ?? 0;
      const vars: SaveVars = input || {};
      if (vars.quiet && vars.form) {
        // Saved in place: the form now matches the saved role, nothing is
        // left to offer back, and this screen stays where it is.
        const snapshot = JSON.stringify(vars.form);
        savedSnapshotRef.current = snapshot;
        setQuietSavedSnapshot(snapshot);
        if (typeof window !== "undefined") window.localStorage.removeItem(draftKey);
        setSavedAt(null);
        setDraftFound(null);
        if (queued > 0) {
          toast.success(`${queued} candidate${queued === 1 ? "" : "s"} will be rescored against the new criteria.`);
        }
        void Promise.all(invalidateKeys.map((k) => qc.invalidateQueries({ queryKey: k })));
        return;
      }
      // Saved on the way to Deploy: the submit says it in one toast (round 3,
      // spec 2: two stacked toasts on Launch → one).
      if (!savingForSubmitRef.current) toast.success(
        (res?.analysis === "queued" ? "Role saved. Analysing your changes now." : "Role saved") +
          (queued > 0
            ? ` ${queued} candidate${queued === 1 ? "" : "s"} will be rescored against the new criteria.`
            : ""),
      );
      if (typeof window !== "undefined") window.localStorage.removeItem(draftKey);
      setSavedAt(null);
      setDraftFound(null);
      setState((cur) => {
        savedSnapshotRef.current = JSON.stringify(cur);
        return { ...cur };
      });
      // The submit that ran this save navigates itself, once it has submitted.
      if (savingForSubmitRef.current) return;
      await Promise.all(invalidateKeys.map((k) => qc.invalidateQueries({ queryKey: k })));
      leavingSavedRef.current = true;
      navigate({ to: returnTo });
    },
    onError: (e) => toastError(e, { fallback: "Save failed" }),
  });

  // Step 3 used to show two adjacent primary saves with overlapping scope
  // ("Save locations and priorities" in the card footer, "Save role brief" in
  // the page footer). The brief save writes the position row without touching
  // the structured locations, so a user who added a location and then clicked
  // the page-footer button lost it, and clicking both in quick succession raced
  // two mutations against the same row. RequisitionEditor now hands its save up
  // here, so step 3 has one control that runs both, in order, never concurrently.
  const reqSaveRef = useRef<(() => Promise<unknown>) | null>(null);
  const stepSaveMutation = useMutation({
    mutationFn: async () => {
      // Locations first: saveRequisitionMeta mirrors the primary location onto
      // the position row, so the brief save must not run before it.
      if (reqDirty && reqSaveRef.current) await reqSaveRef.current();
      if (contentDirty) await saveMutation.mutateAsync();
    },
    // Both inner mutations already surface their own failure toast; an onError
    // here would show the same error twice.
  });

  // "Brief incomplete" — the intake's own list, shown as a hint and never as
  // a reason a save fails.
  const briefHints = useMemo(
    () => roleRequiredness({ ...state, description: stripInlineMarkup(state.description) }).missing,
    [state],
  );

  const progress = useMemo(() => Math.round(((step - 1) / (STEPS.length - 1)) * 100), [step]);

  // Focus the first offending field, but only right after a submit attempt —
  // not every time a message clears while the user is still typing.
  useEffect(() => {
    if (focusToken === 0) return;
    const key = Object.keys(errors)[0];
    if (!key) return;
    const el = document.querySelector<HTMLElement>(`[data-field="${key}"]`);
    if (el) revealField(el);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusToken]);

  // Live re-validation: as soon as a field is corrected its message disappears,
  // without waiting for another Continue / Save.
  useClearResolvedErrors(
    errors,
    setErrors,
    () => allErrors(state),
    [JSON.stringify(state)],
  );

  const qualityDraft: Partial<QualityInput> = useMemo(
    () => ({
      title: state.title,
      description: state.description,
      seniority: state.seniority,
      employment_type: state.employment_type,
      department: state.department ?? "",
      must_have_skills: state.must_have_skills,
      nice_to_have_skills: state.nice_to_have_skills,
      disqualifier_tags: state.disqualifier_tags,
      responsibilities: state.responsibilities,
      experience: state.experience,
      interview_process: state.interview_process,
      screening_questions: state.screening_questions,
      target_start_date: state.target_start_date,
      headcount: typeof state.headcount === "number" ? state.headcount : null,
      work_model: state.work_model,
      location_text: state.location,
      remote_timezones: state.remote_timezones,
      remote_anywhere_in_country: state.remote_anywhere_in_country,
      open_worldwide: state.open_worldwide,
    }),
    [state],
  );
  // ONE validate() (QA round 3, spec 3): the checklist, the footer bar and
  // Deploy's disabled state all read deployItems, so "Ready to deploy" shows
  // only when Deploy will pass. The checklist's own blockers come from the
  // same assessment the panel runs; they only read the form.
  const deployItems: DeployItem[] = useMemo(() => {
    const qualityBlocking = assessJobQuality({
      locations: [],
      travel_expectation: "",
      primary_timezone: "",
      timezone_overlap_hours: null,
      owner_user_id: null,
      reference_code: "",
      compensation_collected: false,
      ...qualityDraft,
      status: String(initial.status),
    } as QualityInput).blocking;
    return validateRole({
      qualityBlocking,
      formErrors: allErrors(state),
      questions: state.screening_questions,
      protectedCount: protectedFindings.length,
      bundledCount: blockingBundled.length,
    });
  }, [qualityDraft, state, protectedFindings, blockingBundled, initial.status]);
  const creating = mode === "create";
  // What a blocked Save said, inline beside it (never a toast).
  const [blockNote, setBlockNote] = useState<string | null>(null);
  useEffect(() => {
    if (blockNote && saveBlockers(deployItems).length === 0) setBlockNote(null);
  }, [blockNote, deployItems]);
  /** "Fix": open the item's step and section, then scroll to and ring its field. */
  const fixItem = (item: DeployItem) => {
    setErrors(allErrors(state));
    const field = item.field ?? gapFocusField(item.id, state.screening_questions);
    if (field) openInForm(item.step, field, quickEdit);
    else if (item.step) setStep(item.step);
  };
  const saveRole = () => {
    const blockers = saveBlockers(deployItems);
    if (blockers.length > 0) {
      setBlockNote(
        blockers.length === 1
          ? `Fix this before saving: ${blockers[0]!.label}.`
          : `Fix ${blockers.length} things before saving. The first is open.`,
      );
      fixItem(blockers[0]!);
      return;
    }
    setBlockNote(null);
    stepSaveMutation.mutate();
  };
  const deployRole = () => {
    setAsked(true);
    if (deployItems.length > 0) {
      fixItem(deployItems[0]!);
      return;
    }
    submitMutation.mutate();
  };
  const canSubmit =
    audience === "client" && ["draft", "needs_clarification"].includes(String(initial.status));
  // The bar counts what stops Deploy; on a role past Deploy, what stops Save.
  const barItems = canSubmit ? deployItems : saveBlockers(deployItems);

  const lifecycleFn = useServerFn(setPositionLifecycle);
  // What Deploy is doing right now, so the button never sits on a bare
  // "Submitting…" for 20 seconds (First-Time Flow report F-31).
  const [deployStep, setDeployStep] = useState<keyof typeof DEPLOY_PROGRESS>("saving");
  const submitMutation = useMutation({
    mutationFn: async () => {
      if (!canSaveLoadedRole(loaded, state.id)) throw new Error(INCOMPLETE_ROLE_SAVE_MESSAGE);
      setDeployStep("saving");
      // reqDirty used to trigger a brief save, which does not write locations at
      // all — unsaved location edits were silently dropped on submit.
      if (reqDirty && reqSaveRef.current) await reqSaveRef.current();
      if (contentDirty) {
        savingForSubmitRef.current = true;
        try {
          await saveMutation.mutateAsync();
        } finally {
          savingForSubmitRef.current = false;
        }
      }
      setDeployStep("deploying");
      return lifecycleFn({ data: { positionId: state.id, action: "submit" } });
    },
    onSuccess: async () => {
      trackRoleDeployed({ positionId: state.id, source: audience });
      toast.success("Role submitted for review.");
      // Saved and submitted: nothing is unsaved, so leaving must not ask.
      leavingSavedRef.current = true;
      // ...and nothing is left to offer back as an unsaved draft.
      if (typeof window !== "undefined") window.localStorage.removeItem(draftKey);
      setDraftFound(null);
      await Promise.all(invalidateKeys.map((k) => qc.invalidateQueries({ queryKey: k })));
      navigate({ to: submittedTo ?? returnTo });
    },
    onError: (e) => toastError(e, { fallback: "We couldn't submit this role. Nothing was lost." }),
  });
  // Any save or submit in flight: Save, Deploy and the lifecycle buttons wait
  // for it, so Deploy can't be pressed while "Saving…" is still showing (QA H6).
  const saveInFlight =
    saveMutation.isPending || stepSaveMutation.isPending || submitMutation.isPending;
  // The side panel names the role's real status; it said "Your role is a
  // draft" on archived and under-review roles too (QA M3).
  const statusLine = creating
    ? "Your role is a draft"
    : `This role is ${computeClientRoleStatus({ status: String(initial.status) }).label.toLowerCase()}`;



  return (
    <div
      className="mx-auto max-w-7xl space-y-5 p-4 sm:p-6"
      // Client experience switch (the Radar guide prop): the mission control
      // look for cards, fields and buttons, scoped in mission-control.css.
      data-mc-surface={radarGuide ? "wizard" : undefined}
    >
      {/* The actions sit at the right of the eyebrow row, so Cancel and "…"
          keep one place whatever the title's length (QA round 3, spec 3:
          they moved from beside to under the H1 with a long title). The
          title below takes the full width and wraps on a phone. */}
      <header className="space-y-1" data-testid="role-editor-header">
        <div className="flex min-h-9 items-center justify-between gap-3">
          <p className="min-w-0 truncate text-xs uppercase tracking-wide text-muted-foreground">
            {audience === "admin"
              ? "Admin · Edit role"
              : creating
                ? "New role"
                : "Edit role"}
          </p>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2" data-testid="role-editor-actions">
            <Button variant="ghost" onClick={() => navigate({ to: returnTo })}>
              Cancel
            </Button>
            {audience === "client" && (
              <RoleEditorLifecycleActions
                orgId={initial.organization_id}
                positionId={initial.id}
                title={state.title || initial.title}
                status={String(initial.status)}
                submittedAt={initial.submitted_at ?? null}
                approvedAt={initial.approved_at ?? null}
                disabled={saveInFlight}
                // An archive or delete leaves the editor on purpose: it must not
                // ask "Leave without saving?" on the way out (QA). Unsaved edits
                // stay in this browser's copy and are offered back.
                onLeaving={() => {
                  leavingSavedRef.current = true;
                }}
                // Client experience switch: Archive and Delete sit in a "…"
                // menu, not ahead of everything else (test report 18 Dec).
                menu={quickEdit}
              />
            )}
          </div>
        </div>
        <div className="min-w-0">
          <h1
            className={
              radarGuide
                ? "break-words text-2xl font-semibold tracking-tight sm:truncate sm:text-3xl"
                : "break-words text-xl font-semibold sm:truncate sm:text-2xl"
            }
          >
            {creating && !initial.title ? "New role" : initial.title || "Untitled role"}
          </h1>
          {quickEdit ? (
            // Client experience switch: the status as a pill that says what to
            // do next ("Draft · check and deploy"), not a small grey word.
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="break-words">{initial.organization_name}</span>
              <EditorStatusBadge status={String(initial.status)} />
            </p>
          ) : (
            <p className="break-words text-sm text-muted-foreground sm:truncate">
              {initial.organization_name} · Status:{" "}
              {audience === "client"
                ? computeClientRoleStatus({ status: String(initial.status) }).label
                : initial.status}
            </p>
          )}
        </div>
      </header>

      {draftFound && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/50 p-3">
          <p className="text-sm">
            An unsaved draft of this job was found
            {savedAt ? ` from ${formatOnThisDevice(savedAt)}` : ""}.
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => {
                setState(draftFound);
                setDraftFound(null);
              }}
            >
              Restore draft
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                window.localStorage.removeItem(draftKey);
                setDraftFound(null);
                setSavedAt(null);
              }}
            >
              Discard
            </Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          {radarGuide && (
            <RadarGuide
              line={radarAck ?? radarLine(WIZARD_RADAR_LINES, step)}
              step={step}
              total={STEPS.length}
              stepLabel={STEPS[step - 1].label}
            />
          )}
          {!summaryHidden && (jdFilled || jdTitleOffer || quickEdit) && (
            <JdReadSummary
              filled={jdFilled ?? []}
              values={state as unknown as Record<string, unknown>}
              onChange={(n, row) => openInForm(n, INLINE_FOCUS_FIELD[row])}
              onDismiss={() => {
                setJdFilled(null);
                setJdTitleOffer(null);
                setSummaryHidden(true);
              }}
              titleOffer={jdTitleMismatch(state.title, jdTitleOffer)}
              onUseTitle={(t) => {
                set("title", t);
                setJdTitleOffer(null);
              }}
              // Client experience switch: every row edits in place and the
              // summary shows each time the editor opens, not only after New
              // role; the 4 steps below are "Advanced settings".
              persistent={quickEdit}
              onSave={quickEdit ? inlineSave : undefined}
              disabled={saveInFlight}
            />
          )}
          {quickEdit && (
            <div className="flex items-baseline justify-between gap-3 pt-1">
              <h2 className="text-sm font-semibold">Advanced settings</h2>
              <p className="text-xs text-muted-foreground">Every detail of the role, in {STEPS.length} steps.</p>
            </div>
          )}
          <div aria-label="Progress">
            <Progress value={progress} />
            <ol className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              {STEPS.map((s) => (
                <li key={s.id} aria-current={s.id === step ? "step" : undefined}>
                  <button
                    type="button"
                    onClick={() => setStep(s.id)}
                    className={
                      s.id === step
                        ? "font-medium text-foreground underline decoration-primary decoration-2 underline-offset-4"
                        : "hover:text-foreground hover:underline"
                    }
                  >
                    {s.id}. {s.label}
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                Step {step}: {STEPS[step - 1].label}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* STEP 1 — Requisition (role definition + compensation fieldset) */}
              {step === 1 && (
                <div className="space-y-6">
                  {dupWarning.length > 0 && (
                    <div className="rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
                      <p className="font-medium">Possible duplicate role</p>
                      <ul className="mt-1 space-y-0.5 text-muted-foreground">
                        {dupWarning.map((m) => (
                          <li key={m.id}>
                            {m.title}
                            {m.department ? ` · ${m.department}` : ""} · {m.status}
                            {m.reference_code ? ` · ${m.reference_code}` : ""}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Check this isn't the same role before saving — duplicates split candidates
                        across two pipelines.
                      </p>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label={fieldLabel("title")} error={errors.title} required className="sm:col-span-2">
                      <Input
                        data-field="title"
                        value={state.title}
                        onChange={(e) => set("title", e.target.value)}
                        placeholder="e.g. Senior Backend Engineer"
                      />
                    </Field>
                    <Field label={fieldLabel("department")}>
                      <Input
                        data-field="department"
                        value={state.department}
                        onChange={(e) => set("department", e.target.value)}
                      />
                    </Field>
                    {/* Location and work model are asked once, on Practicalities,
                        exactly as the intake asks them. */}

                    <Field label={fieldLabel("employment_type")} error={errors.employment_type}>
                      <Select
                        value={state.employment_type}
                        onValueChange={(v) => set("employment_type", v as State["employment_type"])}
                      >
                        <SelectTrigger data-field="employment_type">
                          <SelectValue placeholder="Select…" />
                        </SelectTrigger>
                        <SelectContent>
                          {fieldOptions("employment_type").map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={fieldLabel("seniority")} error={errors.seniority}>
                      <Select value={state.seniority} onValueChange={(v) => set("seniority", v)}>
                        <SelectTrigger data-field="seniority">
                          <SelectValue placeholder="Select…" />
                        </SelectTrigger>
                        <SelectContent>
                          {fieldOptions("seniority").map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={fieldLabel("headcount")} error={errors.headcount}>
                      <Input
                        data-field="headcount"
                        type="number"
                        min={1}
                        max={999}
                        value={state.headcount}
                        onChange={(e) =>
                          set("headcount", e.target.value === "" ? "" : Number(e.target.value))
                        }
                      />
                    </Field>
                  </div>

                  <Field
                    label={fieldLabel("description")}
                    hint={fieldHint("description")}
                  >
<div data-field-anchor="description">
                    <RichTextInput
                      rows={6}
                      ariaLabel="Job description"
                      value={state.description}
                      onChange={(v) => set("description", v)}
                      placeholder="Paste the full job description or describe the role, responsibilities, and success criteria."
                    />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground" aria-live="polite">
                      {jdReading
                        ? "Reading your job description to fill the rest of the role…"
                        : `${stripInlineMarkup(state.description).trim().length} characters`}
                    </p>
                  </Field>


                </div>
              )}

              {/* STEP 2 — Candidate profile and gates */}
              {step === 2 && (
                <div className="space-y-6">
                  <p className="text-sm text-muted-foreground">
                    One list per tag, as on the intake. Each additional must-have narrows the search.
                  </p>
                  <ChipInput
                    label={REQUIREMENT_TAG_LABELS.must_have}
                    hint={`${REQUIREMENT_TAG_EFFECTS.must_have} At least one, or a job description on step 1.`}
                    error={errors.must_have_skills}
                    values={state.must_have_skills}
                    onChange={(v) => set("must_have_skills", v)}
                    placeholder="Type a requirement and press Enter"
                    dataField="must_have_skills"
                    required
                  />
                  <ChipInput
                    label={REQUIREMENT_TAG_LABELS.nice_to_have}
                    hint={REQUIREMENT_TAG_EFFECTS.nice_to_have}
                    values={state.nice_to_have_skills}
                    onChange={(v) => set("nice_to_have_skills", v)}
                    placeholder="e.g. GraphQL, Terraform"
                    dataField="nice_to_have_skills"
                  />
                  <ChipInput
                    label={REQUIREMENT_TAG_LABELS.trainable}
                    hint={REQUIREMENT_TAG_EFFECTS.trainable}
                    values={state.trainable_skills}
                    onChange={(v) => set("trainable_skills", v)}
                    placeholder="e.g. Our internal tooling"
                    dataField="trainable_skills"
                  />
                  <AdvancedSection label="More about the ideal candidate" flat={quickEdit}>
                  <ChipInput
                    label={fieldLabel("certifications_list")}
                    values={state.certifications_list}
                    onChange={(v) => set("certifications_list", v)}
                    placeholder="e.g. AWS SA, PMP, CFA"
                  />
                  <ChipInput
                    label={fieldLabel("tools_platforms")}
                    values={state.tools_platforms}
                    onChange={(v) => set("tools_platforms", v)}
                    placeholder="e.g. Salesforce, Snowflake, Figma"
                  />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label={fieldLabel("experience")} hint={fieldHint("experience")}>
                      <Input
                        value={state.experience}
                        onChange={(e) => set("experience", e.target.value)}
                        placeholder="e.g. 5+ years"
                      />
                    </Field>
                    <Field label={fieldLabel("education")}>
                      <Input
                        value={state.education}
                        onChange={(e) => set("education", e.target.value)}
                        placeholder="e.g. BSc CS or equivalent"
                      />
                    </Field>
                    <Field label={fieldLabel("timezone_requirements")} className="sm:col-span-2">
                      <Input
                        value={state.timezone_requirements}
                        onChange={(e) => set("timezone_requirements", e.target.value)}
                        placeholder="e.g. Must overlap CET 10:00–14:00"
                      />
                    </Field>
                  </div>
                  </AdvancedSection>
                  <Field label={fieldLabel("responsibilities")} hint={fieldHint("responsibilities")}>
                    <Textarea
                      rows={4}
                      value={state.responsibilities}
                      onChange={(e) => set("responsibilities", e.target.value)}
                      placeholder="Own X. Lead Y. Deliver Z."
                    />
                  </Field>
                  <AdvancedSection label="Sourcing rules" flat={quickEdit}>
                  <Field
                    label={fieldLabel("additional_requirements")}
                    hint="Anything else the candidate must have."
                  >
                    <Textarea
                      rows={3}
                      value={state.additional_requirements}
                      onChange={(e) => set("additional_requirements", e.target.value)}
                    />
                  </Field>

{shows("target_titles") && (
                  <>
                  <SectionHeader
                    title="Search criteria"
                    subtitle="Titles, keywords, and the rules that keep bad fits out."
                  />
                  <ChipInput
                    label={fieldLabel("target_titles")}
                    hint="Optional. Titles to source from (current or previous roles)."
                    values={state.target_titles}
                    onChange={(v) => set("target_titles", v)}
                    placeholder="e.g. Senior Software Engineer, Staff Engineer"
                    dataField="target_titles"
                  />
                  <Field
                    label={fieldLabel("title_match_timing")}
                    hint="Should the target title be their current, previous, or either role?"
                  >
                    <Select
                      value={state.title_match_timing}
                      onValueChange={(v) =>
                        set("title_match_timing", v as State["title_match_timing"])
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select…" />
                      </SelectTrigger>
                      <SelectContent>
                        {fieldOptions("title_match_timing").map((o) => (
                          <SelectItem key={o.value} value={o.value}>
                            {o.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>

                  <div>
                    <Label className="mb-2 block text-sm">{fieldLabel("target_company_types")}</Label>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {COMPANY_TYPE_OPTIONS.map((opt) => (
                        <label key={opt} className="flex items-center gap-2 text-sm">
                          <Checkbox
                            checked={state.target_company_types.includes(opt)}
                            onCheckedChange={() => toggleIn("target_company_types", opt)}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <ChipInput
                    label={fieldLabel("include_keywords")}
                    hint="Boost candidates whose profiles contain these terms."
                    values={state.include_keywords}
                    onChange={(v) => set("include_keywords", v)}
                    placeholder="e.g. Kubernetes, distributed systems"
                  />
                  <ChipInput
                    label={fieldLabel("exclude_keywords")}
                    hint="Filter out candidates whose profiles contain these terms."
                    values={state.exclude_keywords}
                    onChange={(v) => set("exclude_keywords", v)}
                    placeholder="e.g. bootcamp only, agency"
                  />
                  </>
                  )}

                  </AdvancedSection>

                  <AdvancedSection label="Screening questions" openSignal={screeningOpenSignal} flat={quickEdit}>
                  {/* One heading: the section's own (QA round 3: "Screening
                      questions" then "Screening Questions" again). */}
                  <p className="text-xs text-muted-foreground">
                    {`Ask only what changes the outcome: up to ${SCREENING_MAX_QUESTIONS} questions, max ${SCREENING_MAX_REQUIRED} mandatory. Each one must map to a must-have and carry a one-line reason the candidate reads.`}
                  </p>
                  {(() => {
                    const qs = state.screening_questions;
                    const requiredCount = countRequired(qs);
                    const atMax = qs.length >= SCREENING_MAX_QUESTIONS;
                    const setQ = (i: number, patch: Partial<ScreeningInput>) =>
                      set(
                        "screening_questions",
                        qs.map((item, idx) => (idx === i ? { ...item, ...patch } : item)),
                      );
                    const addQuestion = () => {
                      const v = qDraft.trim();
                      if (v.length < 3 || atMax) return;
                      const topic = screeningTopicIssue(v);
                      if (topic) {
                        setQTopicError(topic);
                        return;
                      }
                      setQTopicError(null);
                      set("screening_questions", [
                        ...qs,
                        {
                          question: v,
                          answer_type: "text",
                          required: false,
                          dealbreaker: false,
                          must_have: "",
                          why_asked: "",
                        } satisfies ScreeningInput,
                      ]);
                      setQDraft("");
                    };
                    const unmapped = qs.filter(
                      (q) => !q.must_have.trim() || !q.why_asked.trim(),
                    ).length;
                    return (
                      <>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span>
                            {qs.length}/{SCREENING_MAX_QUESTIONS} questions
                          </span>
                          <span aria-hidden>·</span>
                          <span>
                            {requiredCount}/{SCREENING_MAX_REQUIRED} mandatory
                          </span>
                        </div>
                        {unmapped > 0 && (
                          <p
                            className={
                              quickEdit
                                ? "text-xs text-muted-foreground"
                                : "text-xs text-amber-600 dark:text-amber-500"
                            }
                          >
                            {unmappedQuestionsLine(unmapped)}
                          </p>
                        )}
                        <div className="flex gap-2">
                          <Input
                            value={qDraft}
                            onChange={(e) => {
                              setQDraft(e.target.value);
                              if (qTopicError) setQTopicError(null);
                            }}
                            disabled={atMax}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                addQuestion();
                              }
                            }}
                            placeholder={
                              atMax
                                ? `Limit reached (${SCREENING_MAX_QUESTIONS} questions)`
                                : "Add a question and press Enter"
                            }
                          />
                          <Button
                            type="button"
                            variant="secondary"
                            disabled={atMax}
                            onClick={addQuestion}
                          >
                            Add
                          </Button>
                        </div>
                        {qTopicError && (
                          <p className="text-xs text-destructive">{qTopicError}</p>
                        )}
                        {qs.length > 0 && (
                          // Radar look: question rows split by dividers, not a
                          // third card inside the section inside the page card.
                          <ul className={quickEdit ? "mt-1 divide-y border-y" : "mt-1 space-y-2"}>
                            {qs.map((q, i) => {
                              const lockRequired = !q.required && requiredCount >= SCREENING_MAX_REQUIRED;
                              return (
                                <li
                                  key={q.id ?? `new-${i}`}
                                  className={
                                    quickEdit
                                      ? "space-y-3 py-4 text-sm"
                                      : "space-y-2 rounded-md border p-3 text-sm"
                                  }
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <span className="flex-1 min-w-[12rem]">{q.question}</span>
                                    <label className="flex items-center gap-2 text-xs">
                                      <Checkbox
                                        checked={!!q.required}
                                        disabled={lockRequired}
                                        onCheckedChange={(v) => setQ(i, { required: !!v })}
                                      />
                                      <span>{q.required ? "Mandatory" : "Optional"}</span>
                                    </label>
                                    {quickEdit ? (
                                      <button
                                        type="button"
                                        className="-mr-1 -mt-1 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                                        aria-label={`Remove question: ${q.question}`}
                                        title="Remove question"
                                        onClick={() =>
                                          set(
                                            "screening_questions",
                                            qs.filter((_, idx) => idx !== i),
                                          )
                                        }
                                      >
                                        <Trash2 className="h-4 w-4" aria-hidden />
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="text-xs text-muted-foreground underline"
                                        aria-label={`Remove ${q.question}`}
                                        onClick={() =>
                                          set(
                                            "screening_questions",
                                            qs.filter((_, idx) => idx !== i),
                                          )
                                        }
                                      >
                                        Remove
                                      </button>
                                    )}
                                  </div>
                                  {/* Labels are one line and the fields sit on
                                      one baseline (QA round 3: a wrapping label
                                      pushed its field 16px down). */}
                                  <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
                                    <label className="min-w-0 text-xs">
                                      <span className="block truncate text-muted-foreground">Answer</span>
                                      <Select
                                        value={q.answer_type}
                                        onValueChange={(v) =>
                                          setQ(i, {
                                            answer_type: v as ScreeningInput["answer_type"],
                                            // Choices only mean something for "Pick one".
                                            options: v === "single_choice" ? cleanChoices(q.options ?? []) : q.options,
                                          })
                                        }
                                      >
                                        <SelectTrigger
                                          className="mt-1"
                                          aria-label={`Answer type for ${q.question}`}
                                          data-field={`screening-answer-${i}`}
                                        >
                                          <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                          {answerTypeChoices(q.answer_type).map((o) => (
                                            <SelectItem key={o.value} value={o.value}>
                                              {o.label}
                                            </SelectItem>
                                          ))}
                                        </SelectContent>
                                      </Select>
                                    </label>
                                    {q.answer_type === "single_choice" ? (
                                      <ChoiceList
                                        question={q.question}
                                        values={q.options ?? []}
                                        onChange={(options) => setQ(i, { options })}
                                        issue={choicesIssue({ answer_type: q.answer_type, options: q.options ?? [] })}
                                        dataField={screeningChoicesField(i)}
                                      />
                                    ) : (
                                      <span aria-hidden className="hidden sm:block" />
                                    )}
                                  </div>
                                  <div className="grid items-end gap-3 md:grid-cols-2">
                                    <div className="min-w-0 text-xs">
                                      <span className="block truncate text-muted-foreground" id={`must-have-label-${i}`}>
                                        Must-have it tests
                                      </span>
                                      <MustHaveCombobox
                                        className="mt-1"
                                        dataField={screeningMustHaveField(i)}
                                        ariaLabel={`Must-have tested by: ${q.question}`}
                                        value={q.must_have}
                                        mustHaves={state.must_have_skills}
                                        onChange={(v) => setQ(i, { must_have: v })}
                                      />
                                    </div>
                                    <label className="min-w-0 text-xs">
                                      <span className="block truncate text-muted-foreground">
                                        Why we ask (candidates see it)
                                      </span>
                                      <Input
                                        className="mt-1"
                                        data-field={screeningWhyField(i)}
                                        maxLength={200}
                                        value={q.why_asked}
                                        onChange={(e) => setQ(i, { why_asked: e.target.value })}
                                        placeholder="One short line"
                                      />
                                    </label>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </>
                    );
                  })()}
                  </AdvancedSection>
                </div>
              )}

              {/* STEP 3 — Locations, ownership, evaluation priorities */}
              {/* STEP 3 — Practicalities: the intake's own questions, prefilled
                  from what the client answered there. Nothing here is required. */}
              {step === 3 && (
                <div className="space-y-6" data-testid="edit-practicalities">
                  <p className="text-sm text-muted-foreground">
                    Money, place, authorisation, timing. If you do not have an answer yet, leave it —
                    the role is simply marked <span className="font-medium">Brief incomplete</span>{" "}
                    until you do. Nothing on this step is required to save.
                  </p>

                  <SectionHeader title="Location and working model" />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field
                      label={fieldLabel("location")}
                      hint={
                        state.work_model === "remote"
                          ? "Optional for a remote role."
                          : "City and country, or the region candidates must live in."
                      }
                    >
                      <Input
                        data-field="location"
                        value={state.location}
                        onChange={(e) => set("location", e.target.value)}
                        placeholder="Manchester, United Kingdom"
                      />
                    </Field>
                    <Field label={fieldLabel("work_model")} error={errors.work_model}>
                      <Select
                        value={state.work_model || "unset"}
                        onValueChange={(v) =>
                          set("work_model", (v === "unset" ? "" : v) as State["work_model"])
                        }
                      >
                        <SelectTrigger data-field="work_model">
                          <SelectValue placeholder="Choose one" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unset">Choose one</SelectItem>
                          {WORK_MODELS.map((m) => (
                            <SelectItem key={m} value={m}>
                              {WORK_MODEL_LABELS[m]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>

                  {state.work_model === "hybrid" && (
                    <Field
                      label="Days on site each week"
                      hint="Optional. Between 1 and 5 — candidates ask this first."
                    >
                      <Input
                        data-field="onsite_days"
                        inputMode="numeric"
                        className="max-w-[8rem]"
                        value={state.onsite_days}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/[^\d]/g, "").slice(0, 1);
                          set("onsite_days", digits === "" ? "" : Math.min(7, Number(digits)));
                        }}
                        placeholder="3"
                      />
                    </Field>
                  )}

                  {state.work_model === "remote" && (
                    <fieldset className="space-y-3 rounded-lg border p-4" data-field="remote_timezones">
                      <legend className="px-1 text-sm font-medium">
                        Acceptable timezones
                        <span className="ml-2 text-xs font-normal text-muted-foreground">Optional</span>
                      </legend>
                      <p className="text-sm text-muted-foreground">
                        Pick the working-hours bands you can live with, or say anywhere in the country.
                      </p>
                      <label className="flex cursor-pointer items-start gap-3 text-sm">
                        <Checkbox
                          checked={state.remote_anywhere_in_country}
                          onCheckedChange={(c) =>
                            setState((cur) => ({
                              ...cur,
                              remote_anywhere_in_country: c === true,
                              remote_timezones: c === true ? [] : cur.remote_timezones,
                            }))
                          }
                          aria-label="Anywhere in the country — timezone does not matter"
                        />
                        <span>Anywhere in the country — timezone does not matter</span>
                      </label>
                      {!state.remote_anywhere_in_country && (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {TIMEZONE_BANDS.map((tz) => (
                            <label key={tz.value} className="flex cursor-pointer items-start gap-3 text-sm">
                              <Checkbox
                                checked={state.remote_timezones.includes(tz.value)}
                                onCheckedChange={() => toggleIn("remote_timezones", tz.value)}
                                aria-label={tz.label}
                                data-timezone={tz.value}
                              />
                              <span>{tz.label}</span>
                            </label>
                          ))}
                        </div>
                      )}
                    </fieldset>
                  )}

                  <SectionHeader title="Visa sponsorship" subtitle={SPONSORSHIP_WHY_IT_MATTERS} />
                  <div className="space-y-2" role="radiogroup" aria-label="Can you sponsor a visa?">
                    {SPONSORSHIP_OPTIONS.map((opt) => (
                      <label
                        key={opt.value}
                        className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm"
                      >
                        <input
                          type="radio"
                          name="edit-sponsorship-available"
                          value={opt.value}
                          checked={state.sponsorship_available === opt.value}
                          onChange={() =>
                            setState((cur) => ({
                              ...cur,
                              sponsorship_available: opt.value,
                              // Same derivation as the intake: one answer, not two.
                              work_authorization_rule:
                                opt.value === "yes" ? "will_sponsor" : "already_authorized",
                            }))
                          }
                          className="mt-1"
                        />
                        <span>
                          <span className="font-medium">{opt.label}</span>
                          <span className="block text-xs text-muted-foreground">{opt.hint}</span>
                        </span>
                      </label>
                    ))}
                  </div>

                  <SectionHeader title="Compensation" subtitle={COMPENSATION_HONEST_LINE} />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Field label={fieldLabel("currency")}>
                      <Select value={state.currency} onValueChange={(v) => set("currency", v)}>
                        <SelectTrigger aria-label="Currency" data-field="currency">
                          <SelectValue placeholder="Select…" />
                        </SelectTrigger>
                        <SelectContent>
                          {fieldOptions("currency").map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label={fieldLabel("budget_min")} hint={fieldHint("budget_min")}>
                      <Input
                        inputMode="numeric"
                        disabled={state.compensation_undecided}
                        value={state.budget_min}
                        onChange={(e) => set("budget_min", e.target.value.replace(/[^\d.]/g, ""))}
                        placeholder="70000"
                        aria-label="Minimum compensation"
                        data-field="budget_min"
                      />
                    </Field>
                    <Field label={fieldLabel("budget_max")} error={errors.budget_max}>
                      <Input
                        inputMode="numeric"
                        disabled={state.compensation_undecided}
                        value={state.budget_max}
                        onChange={(e) => set("budget_max", e.target.value.replace(/[^\d.]/g, ""))}
                        placeholder="85000"
                        aria-label="Maximum compensation"
                        data-field="budget_max"
                      />
                    </Field>
                    <Field label={fieldLabel("budget_period")}>
                      <Select
                        value={state.budget_period || "year"}
                        onValueChange={(v) => set("budget_period", v)}
                      >
                        <SelectTrigger aria-label="Period" data-field="budget_period">
                          <SelectValue placeholder="Select…" />
                        </SelectTrigger>
                        <SelectContent>
                          {COMP_PERIODS.map((p) => (
                            <SelectItem key={p} value={p}>
                              {COMP_PERIOD_LABELS[p]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>
                  <label className="flex cursor-pointer items-start gap-3 text-sm">
                    <Checkbox
                      checked={state.compensation_undecided}
                      onCheckedChange={(c) =>
                        setState((cur) => ({
                          ...cur,
                          compensation_undecided: c === true,
                          budget_min: c === true ? "" : cur.budget_min,
                          budget_max: c === true ? "" : cur.budget_max,
                        }))
                      }
                      aria-label="Not decided yet"
                    />
                    <span>
                      Not decided yet
                      <span className="block text-xs text-muted-foreground">
                        Recorded as undecided, never as zero.
                      </span>
                    </span>
                  </label>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Equity">
                      <Select
                        value={state.equity || "unset"}
                        onValueChange={(v) => set("equity", (v === "unset" ? "" : v) as State["equity"])}
                      >
                        <SelectTrigger aria-label="Equity">
                          <SelectValue placeholder="Not stated" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unset">Not stated</SelectItem>
                          {COMP_EQUITY.map((k) => (
                            <SelectItem key={k} value={k}>
                              {COMP_EQUITY_LABELS[k]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Bonus">
                      <Input
                        value={state.bonus_structure}
                        onChange={(e) => set("bonus_structure", e.target.value)}
                        placeholder="10% annual bonus"
                      />
                    </Field>
                  </div>
                  <label className="flex cursor-pointer items-start gap-3 text-sm">
                    <Checkbox
                      checked={state.compensation_flexible}
                      onCheckedChange={(c) => set("compensation_flexible", c === true)}
                      aria-label="Flexible for the right person"
                    />
                    <span>Flexible for the right person</span>
                  </label>
                  <Field label={fieldLabel("compensation")} hint="Bonus, relocation, shift premium, or where exactly you have room.">
                    <Textarea
                      rows={2}
                      value={state.compensation}
                      onChange={(e) => set("compensation", e.target.value)}
                      placeholder="Can stretch to 90k for someone exceptional"
                    />
                  </Field>

                  <SectionHeader title={fieldLabel("target_start_date")} />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="When would you like them to start?">
                      {quickEdit ? (
                        // Day, month, year in that order, whatever the
                        // browser's language (test report 18 Dec).
                        <DayMonthYearInput
                          label="Start date"
                          dataField="target_start_date"
                          value={state.target_start_date}
                          onChange={(iso) => set("target_start_date", iso)}
                        />
                      ) : (
                        <Input
                          type="date"
                          data-field="target_start_date"
                          value={state.target_start_date}
                          onChange={(e) => set("target_start_date", e.target.value)}
                        />
                      )}
                    </Field>
                    <Field label={fieldLabel("hiring_urgency")}>
                      <Select
                        value={state.hiring_urgency || "unset"}
                        onValueChange={(v) => set("hiring_urgency", v === "unset" ? "" : v)}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Indicate your hiring timeline" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unset">Not stated</SelectItem>
                          <SelectItem value="asap">ASAP</SelectItem>
                          <SelectItem value="30_days">Within 30 days</SelectItem>
                          <SelectItem value="60_days">Within 60 days</SelectItem>
                          <SelectItem value="90_days">Within 90 days</SelectItem>
                          <SelectItem value="exploratory">Exploratory</SelectItem>
                          {state.hiring_urgency &&
                            !["asap", "30_days", "60_days", "90_days", "exploratory"].includes(state.hiring_urgency) && (
                              <SelectItem value={state.hiring_urgency}>{state.hiring_urgency}</SelectItem>
                            )}
                        </SelectContent>
                      </Select>
                    </Field>
                  </div>
                </div>
              )}

              {/* STEP 4 — Process and confirm, as on the intake. */}
              {step === 4 && (
                <div className="space-y-6" data-testid="edit-process">
                  <SectionHeader title="What rules someone out?" subtitle={DEAL_BREAKER_WHY_IT_MATTERS} />
                  {/* Free-text deal-breakers, in the client's own words, as captured
                      at intake — editable here so a rule learned later can be added. */}
                  <ChipInput
                    label={fieldLabel("disqualifier_tags")}
                    hint="Short rules that rule someone out, e.g. no hands-on Postgres experience."
                    values={state.disqualifier_tags.filter(
                      (t) => !(DISQUALIFIER_OPTIONS as readonly string[]).includes(t),
                    )}
                    onChange={(v) =>
                      set("disqualifier_tags", [
                        ...state.disqualifier_tags.filter((t) =>
                          (DISQUALIFIER_OPTIONS as readonly string[]).includes(t),
                        ),
                        ...v.map((t) => t.slice(0, 120)),
                      ])
                    }
                    placeholder="e.g. no restaurant-scale experience"
                  />

                  {/* Auto-rejection is opt-in: nobody is filtered out by a rule the
                      client did not deliberately open and choose. */}
                  {/* Radar look: a disclosure row between dividers and a flat
                      checkbox list, not a grid in a card in a card (QA round 3). */}
                  <Collapsible className={quickEdit ? "border-y" : "rounded-xl border bg-card/50"}>
                    <CollapsibleTrigger asChild>
                      <button
                        type="button"
                        className={
                          "group flex w-full items-center justify-between gap-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 " +
                          (quickEdit ? "px-0" : "px-4")
                        }
                      >
                        <span className="text-sm font-medium">Add automatic disqualifiers</span>
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          Optional
                          <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
                        </span>
                      </button>
                    </CollapsibleTrigger>
                    <CollapsibleContent
                      className={
                        "data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down " +
                        (quickEdit ? "pb-4" : "border-t px-4 pb-4")
                      }
                    >
                      <p className={quickEdit ? "mb-3 text-xs text-muted-foreground" : "mb-3 mt-3 text-xs text-muted-foreground"}>
                        Anything you tick here rejects candidates automatically — that
                        decision, and its consequences, stay yours.
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {DISQUALIFIER_OPTIONS.map((opt) => (
                          <label key={opt} className="flex items-center gap-2 text-sm">
                            <Checkbox
                              checked={state.disqualifier_tags.includes(opt)}
                              onCheckedChange={() => toggleIn("disqualifier_tags", opt)}
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>

                  <Field label={fieldLabel("interview_process")} hint={fieldHint("interview_process")}>
                    <Textarea
                      rows={3}
                      value={state.interview_process}
                      onChange={(e) => set("interview_process", e.target.value)}
                      placeholder="Screen → Technical → Panel → Offer"
                    />
                  </Field>
                  <Field label={fieldLabel("additional_context")} hint={fieldHint("additional_context")}>
                    <Textarea
                      rows={3}
                      value={state.additional_context}
                      onChange={(e) => set("additional_context", e.target.value)}
                    />
                  </Field>
                  <SectionHeader title="Your interview process" subtitle={INTERVIEW_PROCESS_WHY_IT_MATTERS} />
                  {state.interview_stages.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-4 text-sm">
                      <p className="font-medium">Most clients run three stages</p>
                      <p className="mt-1 text-muted-foreground">
                        {DEFAULT_INTERVIEW_STAGE_TEMPLATE.map((st) => st.name).join(" → ")}.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            set(
                              "interview_stages",
                              DEFAULT_INTERVIEW_STAGE_TEMPLATE.map((st) => ({
                                name: st.name,
                                format: st.format,
                                ownerName: "",
                                ownerEmail: "",
                              })),
                            )
                          }
                        >
                          Use this as a starting point
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            set("interview_stages", [
                              { name: "", format: "video_call", ownerName: "", ownerEmail: "" },
                            ])
                          }
                        >
                          Build my own
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3" data-field="interview_stages">
                      {state.interview_stages.map((stage, index) => {
                        const update = (patch: Partial<State["interview_stages"][number]>) =>
                          set(
                            "interview_stages",
                            state.interview_stages.map((st, i) => (i === index ? { ...st, ...patch } : st)),
                          );
                        return (
                          <div key={index} className="rounded-lg border p-3" data-testid="interview-stage">
                            <div className="flex items-center justify-between border-b pb-2">
                              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                Stage {index + 1}
                              </span>
                              <button
                                type="button"
                                className="text-xs underline text-muted-foreground"
                                onClick={() =>
                                  set(
                                    "interview_stages",
                                    state.interview_stages.filter((_, i) => i !== index),
                                  )
                                }
                              >
                                Remove
                              </button>
                            </div>
                            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                              <Field label="What is this stage?">
                                <Input
                                  value={stage.name}
                                  maxLength={60}
                                  onChange={(e) => update({ name: e.target.value })}
                                  placeholder="Hiring manager interview"
                                />
                              </Field>
                              <Field label="Format">
                                <Select
                                  value={stage.format}
                                  onValueChange={(v) => update({ format: v as InterviewStageFormat })}
                                >
                                  <SelectTrigger aria-label={`Stage ${index + 1} format`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {INTERVIEW_STAGE_FORMATS.map((f) => (
                                      <SelectItem key={f} value={f}>
                                        {INTERVIEW_STAGE_FORMAT_LABELS[f]}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              </Field>
                              <Field label="Who runs it?">
                                <Input
                                  value={stage.ownerName}
                                  onChange={(e) => update({ ownerName: e.target.value })}
                                  placeholder="Dana Okoro"
                                />
                              </Field>
                              <Field label="Their email">
                                <Input
                                  type="email"
                                  value={stage.ownerEmail}
                                  onChange={(e) => update({ ownerEmail: e.target.value })}
                                  placeholder="dana@company.com"
                                />
                              </Field>
                            </div>
                          </div>
                        );
                      })}
                      {state.interview_stages.length < MAX_INTERVIEW_STAGES && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            set("interview_stages", [
                              ...state.interview_stages,
                              { name: "", format: "video_call", ownerName: "", ownerEmail: "" },
                            ])
                          }
                        >
                          Add a stage
                        </Button>
                      )}
                      {errors.interview_stages && (
                        <p role="alert" className="text-xs text-destructive">{errors.interview_stages}</p>
                      )}
                    </div>
                  )}

                  <SectionHeader title="Timeline" />
                  <Field label={fieldLabel("time_to_hire")} hint="Days, e.g. 21. Optional.">
                    <Input
                      className="max-w-[12rem]"
                      value={state.time_to_hire}
                      onChange={(e) => set("time_to_hire", e.target.value)}
                      placeholder="21"
                      data-field="time_to_hire"
                    />
                  </Field>

                  <SectionHeader title="Decision maker" />
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Who makes the final decision?" hint="Name and role.">
                      <Input
                        data-field="decision_maker"
                        value={state.decision_maker}
                        onChange={(e) => set("decision_maker", e.target.value)}
                        placeholder="Dana Okoro, Operations Director"
                      />
                    </Field>
                    <Field label="Their email" error={errors.decision_maker_email}>
                      <Input
                        type="email"
                        data-field="decision_maker_email"
                        value={state.decision_maker_email}
                        onChange={(e) => set("decision_maker_email", e.target.value)}
                        placeholder="dana@company.com"
                      />
                    </Field>
                  </div>

                  {/* Structured locations and scoring priorities: an optional
                      refinement. A client never has to open it. */}
                  {audience === "admin" ? (
                    <RequisitionEditor
                      positionId={state.id}
                      onDirtyChange={setReqDirty}
                      saveRef={reqSaveRef}
                      audience={audience}
                      openWorldwide={state.open_worldwide}
                      workModel={state.work_model}
                      location={state.location}
                      currency={state.currency}
                      budgetMin={state.budget_min}
                      budgetMax={state.budget_max}
                      budgetPeriod={state.budget_period}
                    />
                  ) : (
                    <AdvancedSection label="Several locations, travel and scoring priorities" flat={quickEdit}>
                      <RequisitionEditor
                        positionId={state.id}
                        onDirtyChange={setReqDirty}
                        saveRef={reqSaveRef}
                        audience={audience}
                        openWorldwide={state.open_worldwide}
                        workModel={state.work_model}
                        location={state.location}
                        currency={state.currency}
                        budgetMin={state.budget_min}
                        budgetMax={state.budget_max}
                        budgetPeriod={state.budget_period}
                      />
                    </AdvancedSection>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <div data-field-anchor={PROTECTED_NOTICE_FIELD}>
            <ProtectedCriteriaNotice findings={protectedFindings} onApply={applyProtectedRewrite} />
          </div>
          <div data-field-anchor={BUNDLED_NOTICE_FIELD}>
            <CompoundDealbreakerNotice
              findings={bundledDealbreakers}
              canApply={(f) => splitDealbreaker(f) !== null}
              onApply={(f) => {
                const next = splitDealbreaker(f);
                if (next) set("screening_questions", next);
              }}
              onKeepOptional={(f) =>
                set("screening_questions", keepAsOptionalQuestion(state.screening_questions, f))
              }
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={back}
              disabled={step === 1 || saveMutation.isPending}
            >
              Back
            </Button>
            {/* Save is offered on every step: the edit screen is the saved
                intake, and a client fixing one answer should not have to walk
                to the last step to keep it. With the Radar look, Save and
                Deploy live in the footer bar below; Continue stays here. */}
            <div className="flex flex-wrap items-center gap-2">
              {!quickEdit && (
                <Button
                  type="button"
                  variant={step < LAST_STEP || canSubmit ? "outline" : "default"}
                  onClick={saveRole}
                  disabled={saveInFlight || !dirty}
                  data-testid="save-role"
                >
                  {stepSaveMutation.isPending || saveMutation.isPending ? "Saving…" : "Save this role"}
                </Button>
              )}
              {step < LAST_STEP ? (
                <Button type="button" variant={quickEdit ? "outline" : "default"} onClick={next}>
                  Continue
                </Button>
              ) : (
                !quickEdit &&
                canSubmit && (
                  <Button
                    type="button"
                    onClick={deployRole}
                    disabled={saveInFlight || deployItems.length > 0}
                    title={
                      deployItems.length > 0
                        ? `Still required: ${deployItems.map((g) => g.label).join(", ")}`
                        : undefined
                    }
                  >
                    {radarGuide
                      ? submitMutation.isPending
                        ? DEPLOY_PROGRESS[deployStep]
                        : DEPLOY_LABEL
                      : submitMutation.isPending
                        ? "Submitting…"
                        : "Submit for review"}
                  </Button>
                )
              )}
            </div>
          </div>
          {!quickEdit && blockNote ? (
            <p className="text-sm text-destructive" role="alert" data-testid="save-blocked-note">
              {blockNote}
            </p>
          ) : null}
          {briefHints.length > 0 && (
            <p className="text-xs text-muted-foreground" data-testid="brief-incomplete-hint">
              {/* One readiness state with the checklist (QA 18 Dec, 1a). */}
              {briefHintLine(briefHints, { blockingCount: deployItems.length })}
            </p>
          )}
          {!quickEdit && step === LAST_STEP && canSubmit && deployItems.length > 0 && (
            <p className="text-xs text-muted-foreground">
              Before you can submit, answer: {deployItems.map((g) => g.label).join(", ")}. Everything
              else on the checklist only improves ranking.
            </p>
          )}
          {quickEdit &&
            deployBarShown({
              count: barItems.length,
              canDeploy: canSubmit,
              dirty,
              busy: saveInFlight,
              note: blockNote,
            }) && (
            // Spec 3: one bar, pinned to the bottom of this column (of the
            // screen below 1024px), that says what still stands before Deploy
            // and holds Save and Deploy. Nothing to fix, save or deploy: no
            // bar; the checklist already says nothing is missing.
            <EditorDeployBar
              line={blockNote ?? deployBarLine(barItems.length, { live: !canSubmit, dirty })}
              blocked={barItems.length > 0}
              onFixFirst={barItems[0] ? () => fixItem(barItems[0]!) : undefined}
              save={{
                label: stepSaveMutation.isPending || saveMutation.isPending ? "Saving…" : "Save",
                onClick: saveRole,
                disabled: saveInFlight || !dirty,
              }}
              deploy={
                canSubmit
                  ? {
                      label: submitMutation.isPending ? DEPLOY_PROGRESS[deployStep] : DEPLOY_LABEL,
                      onClick: deployRole,
                      disabled: saveInFlight || deployItems.length > 0,
                    }
                  : undefined
              }
            />
          )}
        </div>

        <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          <JobQualityPanel
            positionId={state.id}
            onJumpToStep={setStep}
            // Client experience switch: a calm checklist whose "Fix" puts the
            // cursor in the field itself, instead of the tinted panel.
            variant={quickEdit ? "checklist" : "panel"}
            onFixGap={quickEdit ? (g) => fixItem(g as DeployItem) : undefined}
            draft={qualityDraft}
            quiet={creating && !asked}
            // The one validate(): the same list as the footer bar and Deploy.
            items={deployItems}
          />

          <div className="rounded-md border bg-muted/50 p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">
              {savedAt ? `Changes kept on this device · ${formatOnThisDevice(savedAt)}` : statusLine}
            </p>
            <p className="mt-1">
              {creating
                ? "Nothing goes out until you press Deploy. Unsaved changes are kept on this device in case you close the tab; Save this role keeps them in your workspace."
                : "Unsaved changes are kept on this device in case you close the tab. Save this role keeps them in your workspace."}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  error,
  required,
  className,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  const labelId = React.useId();
  // Associate the visible label with the control so screen readers announce a name.
  const labelled =
    label && React.isValidElement(children) &&
    !(children.props as Record<string, unknown>)["aria-label"] &&
    !(children.props as Record<string, unknown>)["aria-labelledby"]
      ? React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
          "aria-labelledby": labelId,
        })
      : children;
  return (
    <div className={className}>
      {label && (
        <Label id={labelId} className="mb-1 block text-sm">
          {label}
          {required && <span className="mc-required ml-0.5 text-destructive">*</span>}
        </Label>
      )}
      {labelled}
      {hint && !error && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="border-b pb-2">
      <div className="text-sm font-semibold">{title}</div>
      {subtitle && <div className="mt-0.5 text-xs text-muted-foreground">{subtitle}</div>}
    </div>
  );
}

/**
 * Optional detail, folded away by default. Keeps each step to the handful of
 * answers we actually need, the way the client intake form does.
 */
function AdvancedSection({
  label,
  children,
  openSignal = 0,
  flat = false,
}: {
  label: string;
  children: React.ReactNode;
  /** Opens the section each time it changes to a new non-zero value (a "Fix"). */
  openSignal?: number;
  /**
   * Radar look: a disclosure row between dividers, not a card inside the page
   * card (QA round 3: no card-in-card).
   */
  flat?: boolean;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (openSignal) setOpen(true);
  }, [openSignal]);
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={flat ? "border-t" : "rounded-xl border bg-card/50"}
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className={
            "group flex w-full items-center justify-between gap-3 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 " +
            (flat ? "px-0" : "px-4")
          }
        >
          <span className="text-sm font-medium">{label}</span>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            Optional
            <ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" />
          </span>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent
        className={
          "space-y-6 data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down " +
          (flat ? "pb-4 pt-1" : "border-t px-4 pb-4 pt-4")
        }
      >
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

/**
 * The choices of a "Pick one" screening question: typed one at a time, shown
 * as chips, at least two (test report 18 Dec, item 4).
 */
function ChoiceList({
  question,
  values,
  onChange,
  issue,
  dataField,
}: {
  question: string;
  values: string[];
  onChange: (v: string[]) => void;
  issue: string | null;
  /** The "Add a choice" box's data-field, for the checklist's Fix. */
  dataField?: string;
}) {
  const [typed, setTyped] = useState("");
  const add = () => {
    const v = typed.trim();
    if (!v) return;
    onChange(cleanChoices([...values, v]));
    setTyped("");
  };
  return (
    <div className="min-w-0 text-xs">
      <span className="block truncate text-muted-foreground">Choices</span>
      {/* Wraps inside its column: the box grows to the free width and never
          past the card (QA round 3: it overflowed by ~16px). */}
      <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
        {values.map((v, i) => (
          <span
            key={`${v}-${i}`}
            className="inline-flex max-w-full items-center gap-1 break-all rounded-full bg-secondary py-1 pl-2.5 pr-1.5"
          >
            {v}
            <button
              type="button"
              aria-label={`Remove choice ${v}`}
              className="text-muted-foreground hover:text-foreground"
              onClick={() => onChange(values.filter((_, idx) => idx !== i))}
            >
              ×
            </button>
          </span>
        ))}
        <Input
          className="h-8 min-w-[7rem] max-w-full flex-1 basis-28"
          data-field={dataField}
          aria-label={`Add a choice for ${question}`}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
          placeholder="Add a choice"
        />
      </div>
      {issue ? <p className="mt-1 text-muted-foreground">{issue}</p> : null}
    </div>
  );
}

function ChipInput({
  label,
  hint,
  error,
  values,
  onChange,
  placeholder,
  required,
  dataField,
}: {
  label: string;
  hint?: string;
  error?: string;
  values: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
  required?: boolean;
  dataField?: string;
}) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim().replace(/,$/, "");
    if (!v) return;
    const map = new Map<string, string>();
    for (const x of [...values, v]) {
      const t = x.trim();
      if (!t) continue;
      const k = t.toLowerCase();
      if (!map.has(k)) map.set(k, t);
    }
    onChange(Array.from(map.values()));
    setDraft("");
  };
  return (
    <Field label={label} hint={hint} error={error} required={required}>
      <div className="flex gap-2">
        <Input
          data-field={dataField}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
        />
        <Button type="button" variant="secondary" onClick={add}>
          Add
        </Button>
      </div>
      {values.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {values.map((v, i) => (
            <li
              key={`${v}-${i}`}
              className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs"
            >
              <span>{v}</span>
              <button
                type="button"
                aria-label={`Remove ${v}`}
                className="text-muted-foreground"
                onClick={() => onChange(values.filter((_, idx) => idx !== i))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </Field>
  );
}

