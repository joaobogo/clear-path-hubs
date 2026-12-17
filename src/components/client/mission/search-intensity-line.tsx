import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getRoleControls } from "@/lib/control-room.functions";
import { INTENSITY_PRESETS, type Intensity } from "@/lib/role-intensity";
import { withQueryTimeout } from "@/lib/client/query-timeout";

/**
 * "Search intensity: Standard" on the role page (decision 10A). Read-only:
 * changing it stays with TaaSFlow staff. Read from getRoleControls (the same
 * call and cache key the intensity dial uses); a role it does not return
 * (draft, closed, a failed read) shows nothing rather than a guess.
 */
export function searchIntensityText(
  rows: ReadonlyArray<{ position_id: string; intensity: string | null }> | null | undefined,
  positionId: string,
): { label: string; summary: string } | null {
  const row = rows?.find((r) => r.position_id === positionId);
  if (!row) return null;
  const preset = INTENSITY_PRESETS[(row.intensity ?? "standard") as Intensity];
  if (!preset) return null;
  return { label: preset.label, summary: preset.summary };
}

export function SearchIntensityLine({ orgId, positionId }: { orgId: string; positionId: string }) {
  const listFn = useServerFn(getRoleControls);
  const q = useQuery({
    queryKey: ["role-controls", orgId],
    queryFn: () => withQueryTimeout(listFn({ data: { organization_id: orgId } })),
    enabled: !!orgId,
    retry: false,
    staleTime: 60_000,
  });
  const text = searchIntensityText(q.data, positionId);
  if (!text) return null;
  return <SearchIntensityView label={text.label} summary={text.summary} />;
}

export function SearchIntensityView({ label, summary }: { label: string; summary: string }) {
  return (
    <p className="text-sm" style={{ color: "var(--mc-text-2)" }} data-testid="search-intensity">
      <span title={summary}>
        Search intensity: <span className="font-semibold" style={{ color: "var(--mc-text)" }}>{label}</span>
      </span>
      <span className="ml-2 text-xs" style={{ color: "var(--mc-muted)" }}>
        {summary} To change it, message your TaaSFlow team.
      </span>
    </p>
  );
}
