import { useRouter } from "@tanstack/react-router";
import { BriefQuickEdit } from "./brief-quick-edit";
import { INLINE_STEP } from "@/lib/positions/role-inline-edit";
import { blueprintHasContent } from "@/lib/positions/blueprint-review";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = any;

/**
 * The generated brief panel above already shows the same editable rows for a
 * draft whose drafted blueprint waits for review; the Details brief then
 * keeps its read-only view so the rows are not on the page twice. Pure.
 */
export function generatedBriefShowsKeyRows(position: AnyRow): boolean {
  return (
    String(position?.blueprint_status ?? "") === "ready" &&
    !position?.blueprint_confirmed_at &&
    blueprintHasContent(position?.blueprint)
  );
}

/**
 * Whether Details › Role brief shows editable "Key details" rows instead of
 * its static tiles (QA 18 Dec round 3, item 2): switch on, a draft, someone
 * who can edit, and not already shown by the generated brief panel. Pure.
 */
export function draftBriefKeyDetailsShown(input: {
  draftV2: boolean;
  canEdit: boolean;
  position: AnyRow;
}): boolean {
  return input.draftV2 && input.canEdit && !generatedBriefShowsKeyRows(input.position);
}

/**
 * "Key details" on a draft's brief: the role editor's own in-place rows
 * (BriefQuickEdit → InlineSummaryRows), saved through the editor's own save
 * (savePositionEdit with buildRoleSavePayload). Click a value, change it, a
 * "Saved" tick; the page does not move. "More options" opens the editor at
 * the row's step.
 */
export function DraftBriefKeyDetails(props: { position: AnyRow; positionId: string }) {
  const router = useRouter();
  return (
    <BriefQuickEdit
      position={props.position}
      enabled
      onAdvanced={(k) => {
        void router.navigate({
          to: "/client/positions/$id/edit",
          params: { id: props.positionId },
          search: { step: INLINE_STEP[k] } as never,
        });
      }}
      render={(rows) => rows}
    />
  );
}
