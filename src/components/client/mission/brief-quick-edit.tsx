import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState, type ReactNode } from "react";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";
import { getPositionForEdit, savePositionEdit } from "@/lib/position-edit.functions";
import { kpiCacheKeys } from "@/lib/kpis/cache-keys";
import { canSaveLoadedRole, INCOMPLETE_ROLE_SAVE_MESSAGE, isCompleteEditPayload } from "@/lib/positions/editor-baseline";
import { buildRoleSavePayload, type RoleSaveFormState } from "@/lib/positions/role-save-payload";
import { inlineAckLine, toInlineValues, type InlineRowKey } from "@/lib/positions/role-inline-edit";
import { briefRoleLists } from "@/lib/positions/brief-criteria";
import { InlineSummaryRows, type InlineSave } from "@/components/positions/role-inline-edit";
import { RadarOrb } from "@/components/client/mission/radar-orb";

/** The brief's rows that edit in place, in the order the brief shows them. */
export const BRIEF_QUICK_ROWS: readonly InlineRowKey[] = [
  "seniority",
  "work_model",
  "employment_type",
  "location",
  "salary",
  "must_have_skills",
  "nice_to_have_skills",
];

/** Under the must-have list wherever the brief shows it (QA 18 Dec round 3, item 3). */
export const MUST_HAVE_SCORED_NOTE = "Candidates are scored against these.";

/** The rows split right after the must-haves, so the note can sit under them. Pure. */
export function briefRowRuns(rows: readonly InlineRowKey[]): InlineRowKey[][] {
  const at = rows.indexOf("must_have_skills");
  if (at < 0 || at === rows.length - 1) return [[...rows]];
  return [rows.slice(0, at + 1), rows.slice(at + 1)];
}

/** Statuses whose brief edits in place: a draft, or one we asked about. */
export function briefEditsInPlace(status: unknown): boolean {
  return status === "draft" || status === "needs_clarification";
}

/**
 * Edit in place on the role brief (test report 18 Dec): with the Radar look
 * on and the role still a draft, the brief's key values (seniority, work
 * arrangement, employment type, location, salary, must-haves, nice-to-haves)
 * edit right there instead of "Edit" opening the full form at step 1.
 *
 * It saves through the role editor's own save (savePositionEdit), with the
 * editor's own payload (buildRoleSavePayload) built from the role as the
 * editor loads it (getPositionForEdit), so a change here is exactly the change
 * Save in the editor would make. Nothing new on the server.
 *
 * render(rows) lays the brief out: rows is the editable block, or null when
 * the brief stays read-only (switch off, not a draft, still loading).
 */
export function BriefQuickEdit({
  position,
  enabled,
  onAdvanced,
  render,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  position: any;
  enabled: boolean;
  onAdvanced: (key: InlineRowKey) => void;
  render: (rows: ReactNode | null) => ReactNode;
}) {
  const v2 = useClientExperienceV2();
  const id = String(position?.id ?? "");
  const on = v2 && enabled && !!id && briefEditsInPlace(position?.status);
  const loadFn = useServerFn(getPositionForEdit);
  const saveFn = useServerFn(savePositionEdit);
  const qc = useQueryClient();
  const router = useRouter();
  const edit = useQuery({
    queryKey: kpiCacheKeys.client.positionEdit(id),
    queryFn: () => loadFn({ data: { id } }),
    enabled: on,
    staleTime: 5_000,
  });
  const [ack, setAck] = useState<string | null>(null);
  // Until the editor's copy has loaded, the rows read the role itself (the
  // same lists the editor shows: briefRoleLists).
  const values = useMemo(() => {
    const loaded = edit.data && isCompleteEditPayload(edit.data, id) ? edit.data : null;
    return toInlineValues((loaded ?? briefRoleLists(position)) as unknown as Record<string, unknown>);
  }, [edit.data, id, position]);

  if (!on) return <>{render(null)}</>;

  const save: InlineSave = async (key, patch) => {
    const loaded = edit.data;
    if (!loaded || !isCompleteEditPayload(loaded, id) || !canSaveLoadedRole(loaded, id)) {
      throw new Error(INCOMPLETE_ROLE_SAVE_MESSAGE);
    }
    const form = { ...(loaded as unknown as RoleSaveFormState), ...(patch as Partial<RoleSaveFormState>) };
    await saveFn({ data: buildRoleSavePayload(form, loaded.location) as never });
    qc.setQueryData(kpiCacheKeys.client.positionEdit(id), { ...loaded, ...patch });
    setAck(inlineAckLine(key, toInlineValues(form as unknown as Record<string, unknown>)));
    void qc.invalidateQueries({ queryKey: kpiCacheKeys.client.position(id) });
    void qc.invalidateQueries({ queryKey: kpiCacheKeys.client.positions() });
    void router.invalidate();
    return "saved";
  };

  return (
    <>
      {render(
        <div className="space-y-2" data-testid="brief-quick-edit">
          {ack ? (
            <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2" role="status">
              <RadarOrb size="S" state="done" />
              <p className="text-sm">{ack}</p>
            </div>
          ) : null}
          {/* "Candidates are scored against these." sits right under the
              must-haves (QA 18 Dec round 3, item 3), so the rows render in
              two runs around it. */}
          {briefRowRuns(BRIEF_QUICK_ROWS).map((run, i) => (
            <div key={i}>
              <InlineSummaryRows
                rows={run}
                values={values}
                onSave={edit.data ? save : undefined}
                onAdvanced={onAdvanced}
                disabled={edit.isLoading}
              />
              {run[run.length - 1] === "must_have_skills" && values.must_have_skills.length > 0 ? (
                <p className="pb-1 text-xs text-muted-foreground" data-testid="must-have-scored-note">
                  {MUST_HAVE_SCORED_NOTE}
                </p>
              ) : null}
            </div>
          ))}
        </div>,
      )}
    </>
  );
}
