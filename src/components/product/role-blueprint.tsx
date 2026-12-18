import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Clock, Shield, MapPin, Coins, Radar, GitBranch, Gauge, FileText, ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { APP_LOCALE, WORKSPACE_TIMEZONE, formatDate } from "@/lib/format/datetime";
import { formatEnumLabel } from "@/lib/human-labels";
import { DEFAULT_CALIBRATION } from "@/lib/scoring/engine-calibration";
import { InlineFormattedText } from "@/components/ui/inline-formatted-text";
import { roleBriefStatus, sentenceCase } from "@/lib/client/role-brief-status";
import { roleWorkArrangementLabel } from "@/lib/client/role-work-arrangement";



/**
 * RoleBlueprint — the ATS-grade "source of truth" for a requisition.
 *
 * Every candidate score, shortlist decision, and AI recommendation in the
 * workspace anchors back to the approved blueprint rendered here. When copy
 * elsewhere says "vs blueprint", this is that blueprint.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

export interface RoleBlueprintProps {
  position: AnyRow;
  activity?: AnyRow[];
  /** Client role page keeps the blueprint collapsed by default. */
  defaultOpen?: boolean;
  /**
   * Editable "Key details" rows (QA 18 Dec round 3, item 2): for a draft with
   * the Radar look on, they replace the static must-have / nice-to-have
   * columns and the facts tiles. Null keeps the read-only brief.
   */
  keyDetails?: React.ReactNode;
}

// Mirrors DEFAULT_CALIBRATION so the preview never disagrees with candidate pages.
const RUBRIC_WEIGHTS = {
  must: Math.round(DEFAULT_CALIBRATION.base_weights.must_have * 100),
  nice: Math.round(DEFAULT_CALIBRATION.base_weights.preferred * 100),
  screening: Math.round(DEFAULT_CALIBRATION.base_weights.screening_alignment * 100),
} as const;



function toLabelList(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .map((r) =>
      typeof r === "string"
        ? r
        : // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ((r as any)?.label ?? (r as any)?.name ?? (r as any)?.title ?? (r as any)?.text ?? ""),
    )
    .filter((s: string) => s && s.trim().length > 0);
}

function formatCompensation(comp: AnyRow): string | null {
  if (!comp || typeof comp !== "object") return null;
  const currency = comp.currency ?? "USD";
  const min = comp.min ?? comp.salary_min ?? comp.base_min;
  const max = comp.max ?? comp.salary_max ?? comp.base_max;
  const period = comp.period ?? comp.frequency ?? "year";
  if (min == null && max == null) {
    if (typeof comp.notes === "string") return comp.notes;
    return null;
  }
  const fmt = (n: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
  if (min != null && max != null) return `${fmt(Number(min))} – ${fmt(Number(max))} / ${period}`;
  if (min != null) return `from ${fmt(Number(min))} / ${period}`;
  return `up to ${fmt(Number(max))} / ${period}`;
}

function derivedSourcingChannels(position: AnyRow): { label: string; note: string }[] {
  const ctx = position.intake_context ?? {};
  const custom = Array.isArray(ctx.sourcing_channels)
    ? (ctx.sourcing_channels as unknown[]).map((c) =>
        typeof c === "string" ? { label: c, note: "Requested during intake" } : null,
      )
    : [];
  const filtered = custom.filter(Boolean) as { label: string; note: string }[];
  if (filtered.length > 0) return filtered;

  const seniority = String(position.seniority ?? "").toLowerCase();
  const workModel = String(position.work_model ?? "").toLowerCase();
  const base = [
    { label: "TaaSFlow Talent Memory", note: "Prior vetted candidates matched to this brief" },
    { label: "LinkedIn direct outreach", note: "Targeted by must-have coverage" },
    { label: "Referral network", note: "Warm intros from prior hires" },
  ];
  if (/lead|principal|staff|director|vp|chief|head/.test(seniority)) {
    base.push({ label: "Executive communities", note: "Boutique groups for senior operators" });
  }
  if (/remote|hybrid/.test(workModel)) {
    base.push({ label: "Remote-first communities", note: "Distributed talent pools" });
  } else {
    base.push({ label: "Local market channels", note: "On-the-ground for onsite roles" });
  }
  return base;
}

function humanizeBlueprintAction(action: string): string {
  const raw = (action ?? "").replace(/[._]/g, " ").toLowerCase().trim();
  const map: Record<string, string> = {
    "position submit": "Role brief submitted for review",
    "position status update": "Status changed",
    "position approve": "Role brief approved",
    "position approved": "Role brief approved",
    "position published": "Position published",
    "position update": "Role brief edited",
    "position closed": "Position closed",
    "position archived": "Position archived",
    "position create": "Role created in your workspace",
    "position start review": "Review started",
    "position edit wizard": "Role brief edited",
    "position requisition updated": "Requisition updated",
    "position owner assigned": "Owner assigned",
    "position backup owner assigned": "Backup owner assigned",
    "position intensity changed": "Recruiting intensity changed",
    "position visibility": "Visibility changed",
    "position flagged for reassignment": "Flagged for reassignment",
    "payment exemption granted": "Payment exemption granted",
  };
  return map[raw] ?? titleCase(action.replace(/[._]/g, " "));
}

function titleCase(s: string): string {
  return s
    .split(" ")
    .map((w) => (w ? w[0]!.toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

export function RoleBlueprint({ position, activity = [], defaultOpen = true, keyDetails = null }: RoleBlueprintProps) {
  const mustHaves = toLabelList(position.requirements);
  const nice = toLabelList(position.preferred_requirements);
  const dealbreakers = toLabelList(position.dealbreakers);
  const compensation = formatCompensation(position.compensation);
  const rawNotes =
    typeof position.work_authorization === "string"
      ? position.work_authorization
      : (position.work_authorization?.notes ?? null);
  const cleanNotes =
    typeof rawNotes === "string" && /TAASFLOW_DEMO_SEED/i.test(rawNotes) ? null : rawNotes;
  const workAuth =
    cleanNotes ||
    (typeof position.work_authorization === "object" && position.work_authorization !== null
      ? (position.work_authorization.required ?? position.work_authorization.summary ?? null)
      : null);
  const channels = derivedSourcingChannels(position);

  const intakeNotes: string | null =
    position.intake_context?.notes ??
    position.intake_context?.context ??
    position.intake_context?.summary ??
    (typeof position.intake_context === "string" ? position.intake_context : null);

  const approvalTimeline: { label: string; at: string | null; done: boolean }[] = [
    { label: "Submitted", at: position.submitted_at, done: !!position.submitted_at },
    { label: "Approved", at: position.approved_at, done: !!position.approved_at },
    { label: "Published", at: position.published_at, done: !!position.published_at },
    { label: "Closed", at: position.closed_at, done: !!position.closed_at },
  ];

  const changeLog = (activity ?? [])
    .filter((a: AnyRow) => String(a.action ?? "").startsWith("position."))
    .slice(0, 8);

  // The badge and the line beside it follow the role's real status (a draft
  // read "In review" and "Kept in sync with your approved brief").
  const briefStatus = roleBriefStatus({ status: position.status, approvedAt: position.approved_at });
  // Only an approved brief is "the approved brief"; a draft or one in review is not.
  const briefApproved = !["draft", "in_review", "needs_input"].includes(briefStatus.key);

  return (
    <section
      aria-label="Role brief"
      className="rounded-xl border bg-card overflow-hidden"
      data-qa="role-blueprint"
    >
    <Collapsible defaultOpen={defaultOpen}>
      {/* Header */}
      <CollapsibleTrigger className="group flex w-full flex-wrap items-start justify-between gap-3 border-b bg-muted/30 px-5 py-4 text-left">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-base font-semibold">Role brief</h2>
            {briefStatus.key === "approved" || briefStatus.key === "live" ? (
              <Badge variant="secondary" className="gap-1" data-qa="role-brief-status">
                <CheckCircle2 className="h-3 w-3" /> {briefStatus.label}
              </Badge>
            ) : (
              <Badge variant="outline" data-qa="role-brief-status">
                {briefStatus.label}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Full brief, scoring weights, approval history and change log.
          </p>
        </div>
        <div className="flex items-center gap-2 text-right text-[11px] text-muted-foreground">
          {briefStatus.note}
          <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
        </div>
      </CollapsibleTrigger>

      <CollapsibleContent>
      <div className="p-5 space-y-6">

        {/* Description */}
        {position.description ? (
          <div>
            <SectionLabel>Summary</SectionLabel>
            <p className="text-sm whitespace-pre-wrap text-foreground/90">
              <InlineFormattedText value={position.description} />
            </p>
          </div>
        ) : null}

        {keyDetails ? (
          <div data-testid="role-brief-key-details">
            <SectionLabel>Key details</SectionLabel>
            {keyDetails}
            {dealbreakers.length > 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">Rules someone out: </span>
                {dealbreakers.join(" · ")}
              </p>
            ) : null}
          </div>
        ) : null}

        {/* Requirements grid */}
        {keyDetails ? null : (
        <div className="grid gap-4 md:grid-cols-3">
          <RequirementColumn
            title="Must-have"
            tone="must"
            items={mustHaves}
            emptyHint="No must-haves listed yet"
          />
          <RequirementColumn
            title="Nice-to-have"
            tone="nice"
            items={nice}
            emptyHint="Optional signals not defined"
          />
          <RequirementColumn
            title="Dealbreakers"
            tone="deal"
            items={dealbreakers}
            emptyHint="No hard blockers set"
          />
        </div>
        )}
        {/* This column is the intake's free-text list; the gates candidates
            actually face are the screening questions tagged as dealbreakers.
            Saying so keeps the brief honest when the two differ (audit S-16). */}
        {dealbreakers.length > 0 && !keyDetails && (
          <p className="text-xs text-muted-foreground">
            Dealbreakers are enforced through the screening questions candidates
            answer when applying.
          </p>
        )}

        {/* Facts strip */}
        {keyDetails ? null : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FactTile
            icon={<MapPin className="h-4 w-4" />}
            label="Location & work model"
            primary={
              [position.location, roleWorkArrangementLabel(position) || formatEnumLabel(position.work_model)]
                .filter(Boolean)
                .join(" · ") || "Not set"
            }
            secondary={formatEnumLabel(position.employment_type)}
          />

          <FactTile
            icon={<Coins className="h-4 w-4" />}
            label="Compensation range"
            primary={compensation ?? "Not disclosed"}
            secondary={position.compensation?.equity ? "Equity included" : null}
          />
          <FactTile
            icon={<Shield className="h-4 w-4" />}
            label="Work authorisation"
            primary={workAuth || "As per local law"}
          />
          <FactTile
            icon={<Gauge className="h-4 w-4" />}
            label="Seniority"
            primary={formatEnumLabel(position.seniority) || "Unspecified"}
            secondary={position.department ? String(position.department) : null}
          />

        </div>
        )}

        {/* Scoring rubric preview — the same weighting candidate pages show */}
        <div>
          <SectionLabel>Scoring weights</SectionLabel>
          <p className="text-xs text-muted-foreground mb-2">
            Every candidate score you see is computed against this weighting. Evidence in each candidate
            report cites the specific line item below.
          </p>
          <div className="rounded-lg border">
            <RubricRow
              label="Must-have coverage"
              count={mustHaves.length}
              weight={RUBRIC_WEIGHTS.must}
              tone="must"
            />
            <RubricRow
              label="Nice-to-have signal"
              count={nice.length}
              weight={RUBRIC_WEIGHTS.nice}
              tone="nice"
            />
            <RubricRow
              label="Screening alignment"
              count={null}
              weight={RUBRIC_WEIGHTS.screening}
              tone="nice"
            />
            <RubricRow
              label="Dealbreaker checks"
              count={dealbreakers.length}
              weight={null}
              tone="deal"
              last
            />
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            Dealbreakers are not weighted — they are pass/fail gates that cap a score outright.
          </p>
        </div>


        {/* Talent signals planned */}
        <div>
          <SectionLabel>
            <Radar className="mr-1.5 inline h-3.5 w-3.5" /> Talent signals planned
          </SectionLabel>
          <ul className="grid gap-2 sm:grid-cols-2">
            {channels.map((c, i) => (
              <li
                key={i}
                className="rounded-lg border bg-background/50 p-3 text-sm"
              >
                <div className="font-medium">{c.label}</div>
                <div className="text-xs text-muted-foreground">{c.note}</div>
              </li>
            ))}
          </ul>
        </div>

        {/* Intake notes */}
        {intakeNotes ? (
          <div>
            <SectionLabel>Intake notes</SectionLabel>
            <blockquote className="rounded-lg border-l-2 border-primary/40 bg-muted/30 px-4 py-3 text-sm text-foreground/90 whitespace-pre-wrap">
              {intakeNotes}
            </blockquote>
          </div>
        ) : null}

        {/* Approval history + change log */}
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <SectionLabel>
              <Clock className="mr-1.5 inline h-3.5 w-3.5" /> Approval history
            </SectionLabel>
            <ol className="space-y-2">
              {approvalTimeline.map((t) => (
                <li
                  key={t.label}
                  className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm ${
                    t.done ? "bg-background" : "bg-muted/20 text-muted-foreground"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <CheckCircle2
                      className={`h-3.5 w-3.5 ${t.done ? "text-emerald-600" : "text-muted-foreground/40"}`}
                    />
                    {t.label}
                  </span>
                  <span className="text-xs tabular-nums">
                    {t.at ? formatDate(t.at) : "—"}
                  </span>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <SectionLabel>
              <GitBranch className="mr-1.5 inline h-3.5 w-3.5" /> Change log
            </SectionLabel>
            {changeLog.length === 0 ? (
              <div className="text-sm text-muted-foreground">
                {briefApproved ? "No edits since approval." : "No edits yet."}
              </div>
            ) : (
              <ul className="space-y-1.5 text-sm">
                {changeLog.map((a: AnyRow) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-md border px-3 py-2"
                  >
                    <span className="text-foreground/90">{humanizeBlueprintAction(a.action)}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {a.created_at ? formatDate(a.created_at) : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {briefApproved ? (
        <div className="rounded-lg border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
          Anchored to this brief: every candidate score, shortlist call, and AI recommendation in this
          workspace references the approved brief shown above. Requesting a change opens a new revision —
          earlier assessments stay tied to the brief they were made against.
        </div>
        ) : null}
      </div>
      </CollapsibleContent>
    </Collapsible>
    </section>

  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
      {children}
    </div>
  );
}

function RequirementColumn({
  title,
  tone,
  items,
  emptyHint,
}: {
  title: string;
  tone: "must" | "nice" | "deal";
  items: string[];
  emptyHint: string;
}) {
  // A dealbreakers column with nothing in it is not an alarm: neutral, like
  // nice-to-have (QA 18 Dec round 3, item 2: a pink "0" tile).
  const toneClass =
    tone === "must"
      ? "border-primary/40 bg-primary/5"
      : tone === "nice" || items.length === 0
        ? "border-border bg-background"
        : "border-destructive/30 bg-destructive/5";
  return (
    <div className={`rounded-lg border p-3 ${toneClass}`}>
      <div className="flex items-center justify-between mb-2">
        <div className="text-xs font-semibold uppercase tracking-wide">{title}</div>
        <span className="text-xs text-muted-foreground tabular-nums">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <div className="text-xs text-muted-foreground">{emptyHint}</div>
      ) : (
        <ul className="space-y-1 text-sm">
          {items.map((s, i) => (
            <li key={i} className="flex gap-1.5">
              <span className="text-muted-foreground">•</span>
              <span>{s}</span>
            </li>
          ))}
        </ul>
      )}
      {tone === "must" && items.length > 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">Candidates are scored against these.</p>
      ) : null}
    </div>
  );
}


function FactTile({
  icon,
  label,
  primary,
  secondary,
}: {
  icon: React.ReactNode;
  label: string;
  primary: string;
  secondary?: string | null;
}) {
  return (
    <div className="rounded-lg border bg-background/50 p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
        {icon} {label}
      </div>
      {/* Sentence case, never title case ("As per local law", not "As Per
          Local Law"): values read as they were written. */}
      <div className="mt-1 text-sm font-medium">{sentenceCase(primary)}</div>
      {secondary ? <div className="text-xs text-muted-foreground">{sentenceCase(secondary)}</div> : null}
    </div>
  );
}

function RubricRow({
  label,
  count,
  weight,
  tone,
  last,
}: {
  label: string;
  count: number | null;
  weight: number | null;
  tone: "must" | "nice" | "deal";
  last?: boolean;
}) {
  const bar =
    tone === "must"
      ? "bg-primary"
      : tone === "nice"
        ? "bg-emerald-500"
        : "bg-destructive/70";
  return (
    <div className={`flex items-center gap-4 px-3 py-2.5 ${last ? "" : "border-b"}`}>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-muted-foreground">
          {count == null
            ? "Screening answers against your brief"
            : `${count} ${count === 1 ? "line" : "lines"} in brief`}
        </div>
      </div>
      <div className="w-32">
        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
          <div className={`h-full ${bar}`} style={{ width: `${weight ?? 0}%` }} />
        </div>
      </div>
      <div className="w-12 text-right text-sm font-semibold tabular-nums">
        {weight == null ? "Gate" : `${weight}%`}
      </div>
    </div>
  );
}

