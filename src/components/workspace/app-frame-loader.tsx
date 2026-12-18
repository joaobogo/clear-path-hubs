import { brand } from "@/config/brand";
import { SkeletonTimeout } from "@/components/ds/skeleton-timeout";

/**
 * The first paint of every signed-in page (QA 18 Dec round 3, item 12c).
 *
 * A hard reload of a client page used to paint bare grey blocks with no
 * sidebar and no header: the protected subtree renders on the client only, so
 * the server sent the router's default skeleton in its place, and it stayed up
 * while the session was checked. This is now the app's frame instead: the
 * sidebar and top bar at their real sizes, a small orb and one line.
 *
 * Neutral on purpose. Before the workspace has loaded nobody knows whether its
 * new look is on, so this suits both: white sidebar and top bar (today's
 * look), a page tint between today's white and the new soft blue, and an orb
 * in the shared primary blue. Styles live in styles/app-frame.css (plain
 * classes, no scope), so the server-rendered HTML is already the frame.
 */
export const APP_FRAME_LINE = "Opening your workspace…";

export function AppFrameLoader(props: { line?: string }) {
  const line = props.line ?? APP_FRAME_LINE;
  return (
    <div className="taas-frame" data-testid="app-frame-loader" aria-busy="true">
      <div className="taas-frame__side" aria-hidden="true">
        <div className="taas-frame__brand">
          <img src={brand.logos.primary} alt="" width={116} height={28} className="h-7 w-auto max-w-none" />
          <span className="taas-shimmer taas-frame__bar" style={{ width: "62%" }} />
        </div>
        <div className="taas-frame__nav">
          {[72, 54, 66, 58, 48].map((w, i) => (
            <span key={i} className="taas-shimmer taas-frame__bar" style={{ width: `${w}%` }} />
          ))}
        </div>
      </div>
      <div className="taas-frame__main">
        <div className="taas-frame__top" aria-hidden="true">
          <span className="taas-shimmer taas-frame__bar" style={{ width: 140 }} />
          <span className="taas-shimmer taas-frame__dot" />
        </div>
        <div className="taas-frame__body" role="status" aria-live="polite">
          <span className="taas-frame__orb" aria-hidden="true" />
          <p className="taas-frame__line">{line}</p>
        </div>
      </div>
    </div>
  );
}

/**
 * The route pending for the signed-in subtree: the frame, bounded like every
 * other route pending (tests/unit/no-unbounded-route-loader.test.ts). If the
 * session check never settles it becomes a retryable error, never a frame
 * that waits forever.
 */
export function AppFramePending() {
  return (
    <SkeletonTimeout bare timeoutMs={15_000} onRetry={() => window.location.reload()}>
      <AppFrameLoader />
    </SkeletonTimeout>
  );
}
