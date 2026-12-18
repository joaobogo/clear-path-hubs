import type { ReactNode } from "react";
import { X } from "lucide-react";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useDebouncedTextInput } from "@/hooks/use-debounced-text-input";
import { REASON_LABELS, type SilverReason } from "@/lib/talent-memory.functions";
import { plural, pluralWord } from "@/lib/format/plural";
import {
  CONSENT_OPTIONS,
  STATUS_OPTIONS,
  type PoolFilterState,
} from "@/components/client/talent-memory/pool-filters";
import { RadarPageHeaderView } from "./radar-page-header";

/**
 * Talent pool in the Deep Search Radar look (review 18 Dec, round 3): the one
 * page header with a Radar line counted from the pool the page already loaded
 * ("7 people kept · 3 consented"), and chip filters instead of four grey
 * dropdowns. Switch on only; with it off each piece renders `classic`.
 */

/** "7 people kept · 3 consented". Counted from the rows on the page, never guessed. */
export function talentPoolRadarText(
  rows: ReadonlyArray<{ consent_status?: string | null }>,
  status: string = "active",
): string {
  const n = rows.length;
  if (n === 0) {
    return status === "archived"
      ? "Nobody archived from your pool."
      : "Nobody kept yet. People you save for a later role land here.";
  }
  const consented = rows.filter((r) => r.consent_status === "granted").length;
  const who = `${n} ${n === 1 ? "person" : "people"} ${status === "archived" ? "archived" : "kept"}`;
  return `${who} · ${consented} consented`;
}

export function TalentPoolHeader({
  rows,
  status,
  classic,
}: {
  /** null while the pool is loading or failed: no line rather than a guess. */
  rows: ReadonlyArray<{ consent_status?: string | null }> | null;
  status: string;
  classic: ReactNode;
}) {
  const v2 = useClientExperienceV2();
  if (!v2) return <>{classic}</>;
  return (
    <RadarPageHeaderView
      eyebrow="Talent pool"
      title="Talent pool"
      line={rows ? talentPoolRadarText(rows, status) : null}
      lineTestId="talent-pool-radar-line"
      testId="talent-pool-header"
      className="mb-6"
    >
      <p className="mt-2 text-sm" style={{ color: "var(--mc-muted)" }} data-testid="talent-pool-subtitle">
        Everyone you&apos;ve kept for future roles, including people still in play on a current
        role. Your full shortlists are under Candidates.
      </p>
    </RadarPageHeaderView>
  );
}

export function TalentPoolFilters(props: {
  filters: PoolFilterState;
  setF: (patch: Partial<PoolFilterState>) => void;
  skillOptions: string[];
  resultCount: number;
  totalCount: number;
  classic: ReactNode;
}) {
  const v2 = useClientExperienceV2();
  if (!v2) return <>{props.classic}</>;
  return <TalentPoolChipFilters {...props} />;
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`mc-filter-chip${active ? " mc-filter-chip--on" : ""}`}
    >
      {children}
    </button>
  );
}

export function TalentPoolChipFilters({
  filters,
  setF,
  skillOptions,
  resultCount,
  totalCount,
}: {
  filters: PoolFilterState;
  setF: (patch: Partial<PoolFilterState>) => void;
  skillOptions: string[];
  resultCount: number;
  totalCount: number;
}) {
  const qInput = useDebouncedTextInput(filters.q, (q) => setF({ q }));
  const narrowed =
    !!filters.q ||
    filters.reason !== "all" ||
    filters.consent !== "all" ||
    !!filters.skill ||
    filters.status !== "active";

  return (
    <section aria-label="Search and filters" className="mb-6 space-y-3" data-pool-chip-filters>
      <Input
        placeholder="Search by name, skill, role, notes…"
        value={qInput.value}
        onChange={(e) => qInput.onChange(e.target.value)}
        aria-label="Search talent pool"
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Status">
          {STATUS_OPTIONS.map((o) => (
            <Chip key={o.key} active={filters.status === o.key} onClick={() => setF({ status: o.key })}>
              {o.key === "all" ? "Both" : o.label}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Consent status">
          {CONSENT_OPTIONS.map((o) => (
            <Chip key={o.key} active={filters.consent === o.key} onClick={() => setF({ consent: o.key })}>
              {o.key === "all" ? "Any consent" : o.label.replace(/^Consent /, "")}
            </Chip>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select value={filters.reason} onValueChange={(v) => setF({ reason: v })}>
          <SelectTrigger className="mc-filter-select w-auto min-w-[10rem]" aria-label="Why they were kept">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Any reason</SelectItem>
            {(Object.keys(REASON_LABELS) as SilverReason[]).map((k) => (
              <SelectItem key={k} value={k}>
                {REASON_LABELS[k]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {skillOptions.length > 0 ? (
          <Select value={filters.skill || "all"} onValueChange={(v) => setF({ skill: v === "all" ? "" : v })}>
            <SelectTrigger className="mc-filter-select w-auto min-w-[8rem]" aria-label="Skill">
              <SelectValue placeholder="Any skill" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Any skill</SelectItem>
              {skillOptions.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        <span className="ml-auto text-xs" style={{ color: "var(--mc-muted)" }} data-testid="pool-result-count">
          {resultCount !== totalCount
            ? `${resultCount} of ${totalCount} ${pluralWord(totalCount, "candidate")}`
            : plural(resultCount, "candidate")}
        </span>
        {narrowed ? (
          <button
            type="button"
            className="mc-filter-chip"
            onClick={() => setF({ q: "", reason: "all", consent: "all", status: "active", skill: "" })}
          >
            <X className="h-3 w-3" aria-hidden="true" />
            Clear filters
          </button>
        ) : null}
      </div>
    </section>
  );
}
