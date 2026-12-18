import { PrimaryButton, SecondaryButton } from "@/components/client/mission/buttons";

/**
 * The role editor's footer bar (QA round 3, spec 3): 64px, white, a top
 * border, pinned to the bottom of the content column (full width on a
 * phone). Left: what still stands before Deploy ("2 things before you
 * deploy") or "Ready to deploy"; right: Save (secondary) and Deploy
 * (primary). The line comes from the editor's one validate(), the same list
 * as the checklist and Deploy's disabled state. A blocked action is said
 * here and in the checklist, never in a toast; the line itself is the Fix.
 */
export type BarAction = { label: string; onClick: () => void; disabled?: boolean };

export function EditorDeployBar({
  line,
  blocked,
  onFixFirst,
  save,
  deploy,
}: {
  line: string;
  blocked: boolean;
  /** Opens the first item, as the checklist's Fix does. */
  onFixFirst?: () => void;
  save: BarAction;
  /** Absent once the role is past Deploy: the bar holds Save only. */
  deploy?: BarAction;
}) {
  return (
    <div className="mc-deploy-bar" data-testid="editor-deploy-bar" data-sticky-bar="">
      <div className="mc-deploy-bar__status" aria-live="polite">
        <span className={blocked ? "mc-deploy-bar__dot" : "mc-deploy-bar__dot mc-deploy-bar__dot--ready"} aria-hidden />
        {blocked && onFixFirst ? (
          <button
            type="button"
            id="mc-deploy-bar-line"
            className="mc-deploy-bar__line mc-deploy-bar__line--fix"
            onClick={onFixFirst}
          >
            {line}
            <span className="mc-deploy-bar__fix">Fix</span>
          </button>
        ) : (
          <span className="mc-deploy-bar__line" id="mc-deploy-bar-line">
            {line}
          </span>
        )}
      </div>
      <div className="mc-deploy-bar__actions">
        <SecondaryButton onClick={save.onClick} disabled={save.disabled} data-testid="save-role">
          {save.label}
        </SecondaryButton>
        {deploy ? (
          <PrimaryButton
            onClick={deploy.onClick}
            disabled={deploy.disabled}
            data-testid="deploy-role"
            aria-describedby={blocked ? "mc-deploy-bar-line" : undefined}
          >
            {deploy.label}
          </PrimaryButton>
        ) : null}
      </div>
    </div>
  );
}
