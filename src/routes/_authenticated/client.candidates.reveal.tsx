import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { makeRouteErrorComponent } from "@/components/workspace/route-states";
import { getClientContext } from "@/lib/client-context.functions";
import { getClientCandidates } from "@/lib/client-candidates.functions";
import { getClientExperienceFlag } from "@/lib/client/experience-flag.functions";
import { CLIENT_EXPERIENCE_QUERY_OPTIONS, clientExperienceQueryKey } from "@/hooks/use-client-experience-v2";
import { useAuthUserId } from "@/hooks/use-auth-user-id";
import { useClientOrgSearch } from "@/lib/use-client-org";
import { withQueryTimeout } from "@/lib/client/query-timeout";
import { QueryErrorCard } from "@/components/client/query-error";
import { ScoringReveal } from "@/components/client/mission/scoring-reveal";
import { Card } from "@/components/client/mission/card";
import { RadarOrb } from "@/components/client/mission/radar-orb";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { markSeen, newSinceLastVisit, rankInRole, readSeen, seenKey } from "@/lib/client/scoring-reveal";

/**
 * Screen 7 · Live scoring reveal (spec 9A): each candidate delivered since
 * this user's last visit, played back once. Switch on only; with it off this
 * URL is today's candidates list.
 */
export const Route = createFileRoute("/_authenticated/client/candidates/reveal")({
  validateSearch: (search: Record<string, unknown>): { org?: string; since?: number } => {
    const since = Number(search.since);
    return {
      org: typeof search.org === "string" ? search.org : undefined,
      since: Number.isFinite(since) && since > 0 ? since : undefined,
    };
  },
  head: () => ({ meta: [{ title: "New candidates · Client workspace" }, { name: "robots", content: "noindex" }] }),
  errorComponent: makeRouteErrorComponent("client", "src/routes/_authenticated/client.candidates.reveal.tsx"),
  component: RevealPage,
});

function RevealPage() {
  const orgSearch = useClientOrgSearch();
  const ctxFn = useServerFn(getClientContext);
  const ctxQuery = useQuery({
    queryKey: ["client-context", orgSearch ?? null],
    queryFn: () => ctxFn({ data: orgSearch ? { orgId: orgSearch } : {} }),
  });
  const orgId: string | null = ctxQuery.data?.active?.organization_id ?? null;
  const flagFn = useServerFn(getClientExperienceFlag);
  const flag = useQuery({
    queryKey: clientExperienceQueryKey(orgId),
    queryFn: () => flagFn({ data: { orgId: orgId! } }),
    enabled: !!orgId,
    ...CLIENT_EXPERIENCE_QUERY_OPTIONS,
  });
  if (ctxQuery.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <QueryErrorCard title="We couldn't load your candidates" error={ctxQuery.error} onRetry={() => ctxQuery.refetch()} />
      </div>
    );
  }
  if (!orgId || flag.isPending) return <RevealPending />;
  if (flag.data?.v2 !== true) {
    return <Navigate to="/client/candidates" search={(orgSearch ? { org: orgSearch } : {}) as never} replace />;
  }
  return <RevealView orgId={orgId} />;
}

function RevealPending() {
  return <div className="mx-auto h-96 max-w-7xl animate-pulse px-4 py-8 sm:px-6" aria-busy="true" />;
}

function RevealView({ orgId }: { orgId: string }) {
  const { since: sinceParam } = Route.useSearch();
  const userId = useAuthUserId();
  const listFn = useServerFn(getClientCandidates);
  // The same call and cache key the home uses for its best scores.
  const list = useQuery({
    queryKey: ["client-candidates", orgId, "overview-best"],
    queryFn: () => withQueryTimeout(listFn({ data: { orgId } })),
  });
  const rows = (list.data ?? null) as ClientCandidateDTO[] | null;

  // The queue is fixed the first time everything is known, so marking a
  // candidate as seen never pulls it out from under the screen.
  const [queue, setQueue] = useState<{ ids: string[]; staticView: boolean } | null>(null);
  useEffect(() => {
    if (queue || !rows || !userId) return;
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      storage = null;
    }
    let since: number | null = sinceParam ?? null;
    if (since == null) {
      try {
        const raw = storage?.getItem(`client:lastSeen:${orgId}`);
        since = raw ? Number(raw) : null;
      } catch {
        since = null;
      }
    }
    const seen = readSeen(storage, seenKey(userId, orgId));
    const fresh = newSinceLastVisit(rows, since, seen ?? new Set());
    setQueue({ ids: fresh.map((r) => r.match_id), staticView: seen == null });
  }, [rows, userId, queue, sinceParam, orgId]);

  const [index, setIndex] = useState(0);
  const currentId = queue?.ids[index] ?? null;
  const current = useMemo(() => rows?.find((r) => r.match_id === currentId) ?? null, [rows, currentId]);

  // Plays once: remember it the moment it is shown.
  useEffect(() => {
    if (!current || !userId) return;
    try {
      markSeen(window.localStorage, seenKey(userId, orgId), current.match_id);
    } catch {
      /* storage unavailable: the static view was already chosen */
    }
  }, [current, userId, orgId]);

  if (list.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <QueryErrorCard title="We couldn't load your candidates" error={list.error} onRetry={() => list.refetch()} />
      </div>
    );
  }
  if (!queue) return <RevealPending />;

  if (!current) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Card className="flex flex-col items-center gap-4 p-8 text-center">
          <RadarOrb size="M" state="done" />
          <h1 className="text-xl font-semibold">Nothing new since your last visit.</h1>
          <p className="text-sm" style={{ color: "var(--mc-muted)" }}>
            Deep Search Radar keeps listening. You'll get a notification when your list changes.
          </p>
          <Link to="/client/candidates" className="mc-btn mc-btn--primary">
            See all candidates
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <ScoringReveal
        key={current.match_id}
        candidate={current}
        orgId={orgId}
        position={index + 1}
        total={queue.ids.length}
        rank={rows ? rankInRole(rows, current) : null}
        staticView={queue.staticView}
        onNext={index + 1 < queue.ids.length ? () => setIndex((i) => i + 1) : null}
      />
    </div>
  );
}
