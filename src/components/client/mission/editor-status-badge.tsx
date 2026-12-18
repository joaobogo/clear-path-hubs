import { computeClientRoleStatus } from "@/lib/client-role-status";

/**
 * The status pill under the role editor's title (client experience switch;
 * test report 18 Dec, item 4). A draft reads "Draft · check and deploy" — what
 * to do next — instead of a small grey "Status: Draft". Any other status reads
 * its client label ("Under review", "Active", "Archived").
 */
export function editorStatusLabel(status: string | null | undefined): string {
  const s = computeClientRoleStatus({ status: String(status ?? "draft") });
  return s.key === "draft" ? "Draft · check and deploy" : s.label;
}

export function EditorStatusBadge({ status }: { status: string | null | undefined }) {
  const s = computeClientRoleStatus({ status: String(status ?? "draft") });
  const tone = s.key === "draft" ? "mc-pill--cyan" : s.key === "active" ? "mc-pill--green" : "mc-pill--neutral";
  return (
    <span className={`mc-pill ${tone}`} data-testid="editor-status-badge">
      {editorStatusLabel(status)}
    </span>
  );
}
