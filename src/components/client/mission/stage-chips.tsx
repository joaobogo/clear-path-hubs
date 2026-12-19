import { stageDisplayName } from "@/lib/client/stage-display";
import type { ClientCandidateKpis } from "@/lib/client/candidate-kpi";
import { CountUp } from "./list-build-in";

/**
 * Round 3 · Candidates list stage chips, switch on (report 18 Dec: "replace
 * the spreadsheet stat strip with stage chips that filter"). Counts are the
 * stage partition computeCandidateKpis already derives from the loaded rows,
 * so they add up to the list; a chip sets the page's own `stage` filter.
 */
export type StageChip = { key: string; label: string; count: number | null };

export function stageChips(
  part: ClientCandidateKpis["stage_partition"] | undefined,
  total: number | undefined,
): StageChip[] {
  const chips: StageChip[] = [
    { key: "all", label: "All", count: total ?? null },
    { key: "delivered", label: stageDisplayName("delivered"), count: part?.awaiting ?? null },
    { key: "shortlisted", label: stageDisplayName("shortlisted"), count: part?.shortlisted ?? null },
    { key: "interview_process", label: stageDisplayName("interview_process"), count: part?.interviewing ?? null },
    { key: "offer", label: stageDisplayName("offer"), count: part?.offer ?? null },
    { key: "hired", label: stageDisplayName("hired"), count: part?.hired ?? null },
  ];
  if ((part?.closed ?? 0) > 0) {
    chips.push({ key: "not_moving_forward", label: stageDisplayName("not_moving_forward"), count: part!.closed });
  }
  return chips;
}

export function StageChips({
  kpis,
  active,
  onSelect,
  loading,
  animate = false,
}: {
  kpis: Partial<ClientCandidateKpis> | undefined;
  active: string;
  onSelect: (stage: string) => void;
  loading: boolean;
  /** First load of the session: each real count counts up once it has arrived. */
  animate?: boolean;
}) {
  const chips = stageChips(kpis?.stage_partition, kpis?.delivered);
  return (
    <nav aria-label="Filter by stage" className="mc-stage-chips mb-4" data-mc-stage-chips="true">
      {chips.map((c) => {
        const on = active === c.key || (c.key === "all" && (active === "" || active === "all"));
        return (
          <button
            key={c.key}
            type="button"
            className="mc-stage-chip"
            aria-pressed={on}
            data-on={on ? "true" : "false"}
            onClick={() => onSelect(c.key)}
          >
            <span>{c.label}</span>
            <span className="mc-stage-chip__n mc-num">{loading || c.count == null ? "…" : <CountUp value={c.count} animate={animate} />}</span>
          </button>
        );
      })}
    </nav>
  );
}
