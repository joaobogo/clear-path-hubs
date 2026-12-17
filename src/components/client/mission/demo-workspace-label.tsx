import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getWorkspaceDemoStatus } from "@/lib/client/demo-launch.functions";

/**
 * "Demo workspace" on every screen of the demo workspace (spec 9C), so a
 * prospect on a call, and staff, always know it is not a client's data.
 * Shown only when organizations.is_demo is true; anything else shows nothing.
 */
export function DemoWorkspaceLabel({ orgId }: { orgId: string | null }) {
  const fn = useServerFn(getWorkspaceDemoStatus);
  const q = useQuery({
    queryKey: ["client", "demo-status", orgId],
    queryFn: () => fn({ data: { orgId: orgId! } }),
    enabled: !!orgId,
    staleTime: Infinity,
    retry: false,
  });
  return <DemoWorkspaceChip show={q.data?.isDemo === true} />;
}

export function DemoWorkspaceChip({ show }: { show: boolean }) {
  if (!show) return null;
  // A thin bar in the page flow at the top, not a floating chip: a fixed chip
  // covered content on phones and the sidebar's Collapse control.
  return (
    <div
      className="border-b px-4 py-1 text-center text-xs"
      style={{ borderColor: "var(--mc-border)", background: "var(--mc-bg-2, transparent)" }}
      data-testid="demo-workspace-label"
    >
      <span className="mc-demo-label" role="note">
        Demo workspace
      </span>{" "}
      <span style={{ color: "var(--mc-muted)" }}>Sample data for demonstrations. Nothing here is a real client.</span>
    </div>
  );
}
