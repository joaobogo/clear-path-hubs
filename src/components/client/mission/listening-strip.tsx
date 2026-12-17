import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getOutreachSpine } from "@/lib/outreach.functions";
import { withQueryTimeout } from "@/lib/client/query-timeout";
import { LISTENING_SENTENCE, LISTENING_TITLE, listeningNumbers } from "@/lib/client/listening-strip";
import { RadarOrb } from "./radar-orb";

/** Screen 6 top strip. Same outreach query and cache key as the home and Outreach page. */
export function ListeningStrip(props: {
  orgId: string;
  positionId: string | null;
  rows: ReadonlyArray<{ score?: number | null; human_review?: { reviewed?: boolean | null } | null }> | null;
}) {
  const spineFn = useServerFn(getOutreachSpine);
  const spine = useQuery({
    queryKey: ["outreach-spine", props.orgId],
    queryFn: () => withQueryTimeout(spineFn({ data: { organization_id: props.orgId } })),
    enabled: !!props.positionId,
    retry: false,
  });
  const spineRole = props.positionId
    ? ((spine.data?.roles ?? []) as Array<{ position_id: string; people_contacted: number; people_replied: number }>).find(
        (r) => r.position_id === props.positionId,
      ) ?? null
    : null;
  const numbers = listeningNumbers({ rows: props.rows, spineRole });
  return <ListeningStripView numbers={numbers} />;
}

export function ListeningStripView({ numbers }: { numbers: ReturnType<typeof listeningNumbers> }) {
  return (
    <section className="mc-card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center" aria-label={LISTENING_TITLE}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <RadarOrb size="S" state="working" />
        <p className="min-w-0 text-sm">
          <span className="font-semibold" style={{ color: "var(--mc-text)" }}>
            {LISTENING_TITLE}
          </span>
          <span style={{ color: "var(--mc-muted)" }}> · {LISTENING_SENTENCE}</span>
        </p>
      </div>
      {numbers.length > 0 ? (
        <dl className="flex flex-wrap gap-4">
          {numbers.map((n) => (
            <div key={n.key} title={n.hint}>
              <dt className="text-[11px] uppercase tracking-wide" style={{ color: "var(--mc-muted)" }}>
                {n.label}
              </dt>
              <dd className="mc-num text-lg font-semibold" style={{ color: "var(--mc-text)" }}>
                {n.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}
