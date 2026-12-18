import { useState } from "react";
import { useDebouncedTextInput } from "@/hooks/use-debounced-text-input";
import { useHydrated } from "@/hooks/use-hydrated";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePortalSkin } from "@/components/ui/portal-skin";
import { SlidersHorizontal, Sparkles, X } from "lucide-react";
import { plural, pluralWord } from "@/lib/format/plural";
import { SavedViewsBar } from "@/components/workspace/saved-views-bar";
import {
  STAGE_OPTIONS,
  FIT_OPTIONS,
  CRITICAL_OPTIONS,
  REVIEW_OPTIONS,
  SORT_OPTIONS,
} from "@/components/client/candidates/constants";

export interface CandidatesFiltersState {
  q: string;
  position: string;
  stage: string;
  fit: string;
  critical: string;
  review: string;
  availability: string;
  minExp: string;
  location: string;
  sort: string;
  view: "list" | "compare" | "board";
  filter: "all" | "top" | "interview_pipeline";
  /** "1" = show only unicorn candidates (95+ or an outcome-verified top hire). */
  unicorn: string;
}

/** Filters that live behind the single "Filters" button. */
const ADVANCED_KEYS = ["fit", "availability", "minExp", "location"] as const;
const RESET_TO_ALL = new Set(["stage", "fit", "critical", "review", "availability"]);
/** Chips that are toggles, not values: removing them means "off". */
const RESET_TO_OFF = new Set(["unicorn"]);

export function CandidatesFiltersPanel({
  search,
  setF,
  positions,
  availabilityOptions,
  activeFilters,
  clearFilters,
  orgId,
  ctxRole,
  onApplySavedView,
  resultCount,
  totalCount,
  compactOnPhone = false,
  hideStage = false,
}: {
  search: CandidatesFiltersState;
  setF: (patch: Partial<CandidatesFiltersState>) => void;
  positions: Array<{ id: string; title: string }>;
  availabilityOptions: string[];
  activeFilters: { key: string; label: string }[];
  clearFilters: () => void;
  orgId: string | undefined;
  ctxRole: string | undefined;
  onApplySavedView: (f: Record<string, unknown>) => void;
  resultCount?: number;
  totalCount?: number;
  /**
   * Client experience switch: on a phone, only the search box shows until
   * "Filters" is tapped (QA 17 Dec: the filters took two screens before the
   * first candidate). Desktop is unchanged.
   */
  compactOnPhone?: boolean;
  /** The page shows stage chips instead, so the stage menu would repeat them. */
  hideStage?: boolean;
}) {
  const hydrated = useHydrated();
  // Under the new look this popover wears the scope like menus do, so its
  // "Done" is the one primary blue (round 3: it rendered a muted navy).
  // Without a look provider this is undefined and nothing changes.
  const popoverSkin = usePortalSkin("menu");
  const [open, setOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const phoneHidden = compactOnPhone && !phoneOpen ? "hidden" : "flex";
  // Keystrokes stay local; only the applied filter is debounced (see hook docs).
  const qInput = useDebouncedTextInput(search.q, (q) => setF({ q }));
  const advancedCount = ADVANCED_KEYS.filter((k) => {
    const v = search[k];
    return !!v && v !== "all";
  }).length;

  return (
    <section aria-label="Search and filters" className="mb-4 rounded-xl border bg-card p-3 sm:p-4">
      {/* Primary row: search · role · stage · Filters */}
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <Input
          className="md:flex-1 md:min-w-[14rem]"
          placeholder="Search by name, skill, role, location…"
          value={qInput.value}
          onChange={(e) => qInput.onChange(e.target.value)}
          aria-label="Search candidates"
        />
        {compactOnPhone && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="md:hidden"
            aria-expanded={phoneOpen}
            onClick={() => setPhoneOpen((v) => !v)}
          >
            {phoneOpen ? "Hide filters" : `Filters${activeFilters.length ? ` (${activeFilters.length})` : ""}`}
          </Button>
        )}
        <div className={`${phoneHidden} flex-col gap-2 md:contents`}>
        <Select
          value={search.position || "all"}
          onValueChange={(v) => setF({ position: v === "all" ? "" : v })}
        >
          <SelectTrigger
            className="md:w-64 md:shrink-0"
            aria-label="Role"
            title={positions.find((p) => p.id === search.position)?.title ?? "All roles"}
          >
            <SelectValue placeholder="All roles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            {positions.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hideStage ? null : (
        <Select value={search.stage} onValueChange={(v) => setF({ stage: v })}>
          <SelectTrigger className="md:w-44" aria-label="Stage">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STAGE_OPTIONS.map((o) => (
              <SelectItem key={o.key} value={o.key}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        )}
        {/* Label beside the menu, not above it: stacked, it pushed the Sort
            menu below the row's other controls (report 18 Dec: misaligned
            filter row). */}
        {/* Never squeezed: when a filter badge widened "Filters" the Sort
            menu shrank and lost its chevron (round 3). */}
        <div className="flex flex-col gap-1 md:shrink-0 md:flex-row md:items-center md:gap-2">
          <label
            htmlFor="candidates-sort"
            className="text-[11px] font-medium text-muted-foreground md:text-xs"
          >
            Sort
          </label>
          <Select value={search.sort} onValueChange={(v) => setF({ sort: v })}>
            <SelectTrigger
              id="candidates-sort"
              className="gap-2 md:w-44 md:shrink-0 [&>span]:min-w-0 [&>svg]:shrink-0"
              disabled={!hydrated}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SORT_OPTIONS.map((o) => (
                <SelectItem key={o.key} value={o.key}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className="justify-center md:w-auto md:shrink-0"
              aria-label="More filters"
            >
              <SlidersHorizontal className="mr-2 h-4 w-4" />
              Filters
              {advancedCount > 0 && (
                <span className="ml-2 rounded-full bg-primary px-1.5 text-[11px] font-medium text-primary-foreground tabular-nums">
                  {advancedCount}
                </span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className={popoverSkin ? `${popoverSkin} mc-portal--popover w-[22rem] space-y-3` : "w-[22rem] space-y-3"}
          >
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">More filters</p>
              {advancedCount > 0 && (
                <Button size="sm" variant="ghost" onClick={clearFilters}>
                  Reset
                </Button>
              )}
            </div>
            <FilterField label="Fit">
              <Select value={search.fit} onValueChange={(v) => setF({ fit: v })}>
                <SelectTrigger aria-label="Fit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FIT_OPTIONS.map((o) => (
                    <SelectItem key={o.key} value={o.key}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FilterField>
            <FilterField label="Availability">
              <Select value={search.availability} onValueChange={(v) => setF({ availability: v })}>
                <SelectTrigger aria-label="Availability">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any availability</SelectItem>
                  {availabilityOptions.map((a) => (
                    <SelectItem key={a} value={a}>
                      {a}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FilterField>
            <FilterField label="Experience">
              <Select
                value={search.minExp || "all"}
                onValueChange={(v) => setF({ minExp: v === "all" ? "" : v })}
              >
                <SelectTrigger aria-label="Minimum experience">
                  <SelectValue placeholder="Any experience" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Any experience</SelectItem>
                  <SelectItem value="2">2+ years</SelectItem>
                  <SelectItem value="5">5+ years</SelectItem>
                  <SelectItem value="8">8+ years</SelectItem>
                  <SelectItem value="12">12+ years</SelectItem>
                </SelectContent>
              </Select>
            </FilterField>
            <FilterField label="Location">
              <Input
                placeholder="Location"
                value={search.location}
                onChange={(e) => setF({ location: e.target.value })}
                aria-label="Filter by location"
              />
            </FilterField>
            <Button className="w-full" size="sm" onClick={() => setOpen(false)}>
              Done
            </Button>
          </PopoverContent>
        </Popover>

        {/* View is always list — no card/side-by-side toggle */}
        </div>
      </div>

      {/* Result count · active filter chips · saved views */}
      {/* Height reserved (round 3: the row jumped 44px as filter chips and
          "Clear all" came and went). */}
      <div className="mt-3 flex min-h-11 flex-wrap items-center gap-2" data-candidates-result-row="true">
        <span className="text-xs text-muted-foreground" data-testid="candidates-result-count">
          {(() => {
            // The list below shows the one loading skeleton (QA M7).
            if (resultCount == null) return "";
            const count = resultCount;
            if (typeof totalCount === "number" && totalCount !== count) {
              return `${count} of ${totalCount} ${pluralWord(totalCount, "candidate")}`;
            }
            return plural(count, "candidate");
          })()}
        </span>
        {activeFilters.map((f) => (
          <span
            key={f.key}
            className="inline-flex items-center gap-1 rounded-full border bg-background px-2 py-0.5 text-xs"
          >
            {f.label}
            <button
              onClick={() =>
                setF({
                  [f.key]: RESET_TO_OFF.has(f.key) ? "0" : RESET_TO_ALL.has(f.key) ? "all" : "",
                } as never)
              }
              className="text-muted-foreground hover:text-foreground"
              aria-label={`Remove ${f.label}`}
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        {activeFilters.length > 0 && (
          <Button size="sm" variant="ghost" className="sm:h-7" onClick={clearFilters}>
            Clear all
          </Button>
        )}
        {/* List / Board is a view of the same result set — it only writes the
            search param, so the choice is deep-linkable and survives back. */}
        <div className="inline-flex rounded-md border p-0.5" role="group" aria-label="Result view">
          <Button
            size="sm"
            variant={search.view === "board" ? "ghost" : "secondary"}
            className="h-11 min-w-11 px-3 text-xs sm:h-7 sm:min-w-0 sm:px-2"
            aria-pressed={search.view !== "board"}
            onClick={() => setF({ view: "list" } as never)}
          >
            List
          </Button>
          <Button
            size="sm"
            variant={search.view === "board" ? "secondary" : "ghost"}
            className="h-11 min-w-11 px-3 text-xs sm:h-7 sm:min-w-0 sm:px-2"
            aria-pressed={search.view === "board"}
            onClick={() => setF({ view: "board" } as never)}
          >
            Board
          </Button>
        </div>
        <div className={compactOnPhone && !phoneOpen ? "ml-auto hidden md:block" : "ml-auto"}>
          <SavedViewsBar
            surface="client_candidates"
            organizationId={orgId ?? undefined}
            currentFilters={{
              q: search.q,
              position: search.position,
              stage: search.stage,
              fit: search.fit,
              critical: search.critical,
              review: search.review,
              availability: search.availability,
              minExp: search.minExp,
              location: search.location,
              sort: search.sort,
              view: search.view,
              filter: search.filter,
              unicorn: search.unicorn,
            }}
            onApply={onApplySavedView}
            canShare={ctxRole === "client_admin"}
          />
        </div>
      </div>
    </section>
  );
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}
