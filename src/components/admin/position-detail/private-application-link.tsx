import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getPositionPrivateLink, managePositionPrivateLink } from "@/lib/jobs/private-links.functions";
import { Button } from "@/components/ui/button";

export function usePositionPrivateLink(positionId: string, enabled: boolean) {
  const read = useServerFn(getPositionPrivateLink);
  return useQuery({ queryKey: ["position-private-link", positionId], queryFn: () => read({ data: { position_id: positionId } }), enabled, staleTime: 0 });
}

export function PrivateApplicationLinkCard({ positionId, status }: { positionId: string; status: string }) {
  const qc = useQueryClient();
  const link = usePositionPrivateLink(positionId, true);
  const manage = useServerFn(managePositionPrivateLink);
  const mutation = useMutation({
    mutationFn: (action: "create" | "disable" | "replace") => manage({ data: { position_id: positionId, action } }),
    onSuccess: async (result) => {
      qc.setQueryData(["position-private-link", positionId], result);
      await qc.invalidateQueries({ queryKey: ["position-private-link", positionId] });
      await qc.invalidateQueries({ queryKey: ["admin-position-audit", positionId] });
      toast.success("Private application link updated.");
    },
    onError: () => toast.error("Could not update the link. Refresh and try again."),
  });
  const copy = async () => {
    if (!link.data?.enabled) return;
    try {
      await navigator.clipboard.writeText(`https://taasflow.com/private-role/${link.data.token}`);
      toast.success("Private application link copied.");
    } catch {
      toast.error("Your browser could not copy the link. Try again with clipboard access enabled.");
    }
  };
  return <section className="rounded-lg border bg-card p-5 text-sm" aria-label="Private application link">
    <h2 className="font-semibold">Private application link</h2>
    <p className="mt-1 text-xs text-muted-foreground">Not on the job board. Only people with the link can apply.</p>
    {status !== "active" && <p className="mt-2 text-xs text-muted-foreground">This link starts working when the role is activated.</p>}
    {link.isPending ? <p className="mt-3" role="status">Loading link…</p> : link.isError ? <p className="mt-3" role="alert">Could not load the link. <Button variant="outline" size="sm" onClick={() => void link.refetch()}>Try again</Button></p> : <>
      <p className="mt-3 text-xs">{link.data ? (link.data.enabled ? "Link is on" : "Link is off") : "No private link created"}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {!link.data ? <Button size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate("create")}>Create link</Button> : <>
          <Button size="sm" disabled={!link.data.enabled || mutation.isPending} onClick={() => void copy()}>Copy link</Button>
          <Button variant="outline" size="sm" disabled={!link.data.enabled || mutation.isPending} onClick={() => mutation.mutate("disable")}>Turn off</Button>
          <Button variant="outline" size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate("replace")}>Replace link</Button>
        </>}
      </div>
      {link.data && <p className="mt-2 text-xs text-muted-foreground">Replacing the link turns it on and immediately stops the old link from working.</p>}
    </>}
  </section>;
}
