import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getPositionHiringCompany,
  setPositionHiringCompany,
} from "@/lib/position-hiring-company.functions";

/**
 * Staff-only: the company this role hires for when the client is a recruiting
 * firm. Feeds the candidate briefing; never shown on the job board or to
 * candidates. Saving does not re-score anyone.
 */
export function HiringCompanyCard({
  positionId,
  clientName,
}: {
  positionId: string;
  clientName?: string | null;
}) {
  const qc = useQueryClient();
  const getFn = useServerFn(getPositionHiringCompany);
  const setFn = useServerFn(setPositionHiringCompany);
  const key = ["admin-position-hiring-company", positionId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => getFn({ data: { position_id: positionId } }),
  });
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(q.data?.hiring_company_name ?? "");
    setNote(q.data?.context_note ?? "");
  }, [q.data]);

  const dirty =
    name.trim() !== (q.data?.hiring_company_name ?? "") ||
    note.trim() !== (q.data?.context_note ?? "");

  const save = async () => {
    setBusy(true);
    try {
      await setFn({
        data: { position_id: positionId, hiring_company_name: name, context_note: note },
      });
      toast.success(name.trim() ? "Hiring company saved." : "Hiring company cleared.");
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border bg-card p-5 text-sm">
      <h2 className="flex items-center gap-1.5 font-semibold">
        <Lock className="h-3.5 w-3.5" aria-hidden />
        Hiring company (confidential)
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Fill this in when {clientName || "the client"} recruits for another company. The candidate
        briefing then names this company as the employer and {clientName || "the client"} as the
        recruiting firm. Staff only: never shown on the job board or to candidates. Saving does not
        re-score anyone; briefings pick it up the next time they are generated.
      </p>
      <div className="mt-3 space-y-3">
        <div className="space-y-1">
          <Label htmlFor={`hc-name-${positionId}`}>Company</Label>
          <Input
            id={`hc-name-${positionId}`}
            value={name}
            maxLength={200}
            placeholder="Leave empty if the client is the employer"
            onChange={(e) => setName(e.target.value)}
            disabled={q.isLoading || busy}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`hc-note-${positionId}`}>Context for the briefing (optional)</Label>
          <Input
            id={`hc-note-${positionId}`}
            value={note}
            maxLength={500}
            placeholder="e.g. Snowflake's migration partner"
            onChange={(e) => setNote(e.target.value)}
            disabled={q.isLoading || busy}
          />
        </div>
        {q.isError ? (
          <p className="text-xs text-destructive">Could not load the hiring company.</p>
        ) : null}
        <Button size="sm" onClick={save} disabled={!dirty || busy || q.isLoading}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}
