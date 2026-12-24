import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getWorkspaceDemoStatus } from "@/lib/client/demo-launch.functions";

/**
 * "Demo workspace" on every screen of the demo workspace (spec 9C), so a
 * prospect on a call, and staff, always know it is not a client's data.
 * Shown only when organizations.is_demo is true; anything else shows nothing.
 */
export function DemoWorkspaceLabel({
  orgId,
  known = null,
}: {
  orgId: string | null;
  /**
   * Wave 5 (CLS): whether the workspace is the demo, as the workspace context
   * already said (getClientContext's active.is_demo). The bar then renders
   * with the workspace at first paint instead of arriving ~1 s later and
   * pushing every page down 30px. null = not known: read it as before.
   */
  known?: boolean | null;
}) {
  const fn = useServerFn(getWorkspaceDemoStatus);
  const q = useQuery({
    queryKey: ["client", "demo-status", orgId],
    queryFn: () => fn({ data: { orgId: orgId! } }),
    enabled: !!orgId,
    // The context's answer stands in until the own read confirms it (only
    // isDemo is used here; isStaff stays false until then).
    placeholderData: typeof known === "boolean" ? { isDemo: known, isStaff: false } : undefined,
    // Report 18 Dec: My profile showed no demo bar while Privacy did. The
    // read ran once with no retry and its answer was kept for the whole
    // session, so one failed or unauthenticated first read (the same page
    // load where the sign-in email never arrived) hid the bar for good.
    // Retry, and re-check after a few minutes, instead.
    staleTime: 5 * 60 * 1000,
    retry: 2,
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
