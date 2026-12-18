/**
 * "Share shortlist" on the role page header. Opens the existing
 * ShareShortlistDialog with the role's live shortlist: everyone still in play
 * (shortlisted, interviewing, offer), or, before anyone is shortlisted, the
 * candidates delivered for review. Hired and not-moving-forward candidates are
 * never shared. Creating a link sends nothing: the client copies it.
 *
 * Reads the same cached candidate list the role page already loads, so the
 * button costs no extra request once the list is on screen.
 */
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShareShortlistDialog } from "@/components/client/share-shortlist-dialog";
import { getClientCandidates } from "@/lib/client-candidates.functions";
import { roleCandidatesKey } from "@/components/client/position-detail/role-candidates";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { sortCandidates } from "@/lib/client-candidate-list-filter";
import { shareIdsWithSelection, useRoleSelection } from "@/lib/client/role-selection";

const IN_PLAY = new Set(["shortlisted", "interview_process", "offer"]);
const MAX_SHARE = 50;

/**
 * The button's state while the candidates load (QA 18 Dec, finding 5): it
 * looks ready and says "Loading…", never "appears once candidates are
 * delivered" for a role that has them. Pure, for tests.
 */
export function shareButtonState(input: { loading: boolean; count: number }): {
  disabled: boolean;
  pending: boolean;
  title: string | undefined;
} {
  if (input.loading) return { disabled: false, pending: true, title: "Loading…" };
  if (input.count === 0) {
    return { disabled: true, pending: false, title: "Share appears once candidates are delivered for this role." };
  }
  return { disabled: false, pending: false, title: undefined };
}

/** Which candidates a role's share link carries. Pure, for tests. */
export function shortlistShareIds(rows: readonly Pick<ClientCandidateDTO, "match_id" | "stage">[]): string[] {
  const inPlay = rows.filter((r) => IN_PLAY.has(String(r.stage)));
  const pick = inPlay.length > 0 ? inPlay : rows.filter((r) => String(r.stage) === "delivered");
  return pick.slice(0, MAX_SHARE).map((r) => r.match_id);
}

export function ShareShortlistButton({
  orgId,
  positionId,
  positionTitle,
}: {
  orgId: string;
  positionId: string;
  positionTitle: string;
}) {
  const [open, setOpen] = useState(false);
  const listFn = useServerFn(getClientCandidates);
  const q = useQuery({
    queryKey: roleCandidatesKey(orgId, positionId),
    queryFn: () => listFn({ data: { orgId, positionId } }),
  });
  const ticked = useRoleSelection(positionId);
  const ids = useMemo(() => {
    const rows = (q.data ?? []) as ClientCandidateDTO[];
    // Ticked in the role's candidate list: exactly those, in the list's order.
    return shareIdsWithSelection(sortCandidates(rows, "score"), ticked, shortlistShareIds(rows));
  }, [q.data, ticked]);
  const names = useMemo(() => {
    const byId = new Map(((q.data ?? []) as ClientCandidateDTO[]).map((r) => [r.match_id, r.candidate?.display_name ?? ""]));
    return ids.map((id) => byId.get(id) ?? "");
  }, [ids, q.data]);
  const state = shareButtonState({ loading: q.isPending, count: ids.length });
  // Pressed while loading: open as soon as there is something to share.
  const [openWhenLoaded, setOpenWhenLoaded] = useState(false);
  useEffect(() => {
    if (!openWhenLoaded || state.pending) return;
    setOpenWhenLoaded(false);
    if (ids.length > 0) setOpen(true);
  }, [openWhenLoaded, state.pending, ids.length]);

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => (state.pending ? setOpenWhenLoaded(true) : setOpen(true))}
        disabled={state.disabled}
        aria-busy={state.pending || undefined}
        title={state.title}
        data-qa-action="share-shortlist"
      >
        <Share2 className="mr-1.5 h-3.5 w-3.5" aria-hidden />
        {ticked.length > 0 && ids.length > 0 && !state.pending ? `Share ${ids.length} selected` : "Share shortlist"}
      </Button>
      {open && (
        <ShareShortlistDialog
          open={open}
          onOpenChange={setOpen}
          orgId={orgId}
          positionId={positionId}
          matchIds={ids}
          names={names}
          suggestedTitle={`${positionTitle} shortlist`}
        />
      )}
    </>
  );
}
