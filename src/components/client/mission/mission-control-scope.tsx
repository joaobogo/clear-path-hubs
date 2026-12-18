import { useEffect, useState, type ReactNode } from "react";
import { RadarPortalSkin } from "./radar-portal-skin";
import { RadarToastSkin } from "./radar-toasts";
import { RadarSurfaceSkin } from "./radar-empty-state";

/**
 * The one wrapper that turns the client area into mission control.
 *
 * Rendered only when the workspace's client_experience_v2 switch is on; with
 * the switch off the client layout does not render this at all, so today's
 * tree is unchanged. Every style lives under .tf-mc (src/styles/mission-control.css).
 * The theme is light (build spec v3): never add the .dark class here.
 *
 * data-motion: "on" while the tab is visible, "paused" while it is hidden, so
 * the orb and radar never animate in a background tab. Reduced motion is
 * handled in CSS (prefers-reduced-motion turns every animation off).
 */
export function MissionControlScope({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (typeof document === "undefined") return;
    const sync = () => setVisible(document.visibilityState !== "hidden");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);
  return (
    <div className="tf-mc" data-motion={visible ? "on" : "paused"} data-client-experience="v2">
      {/* Dialogs and menus are portalled outside this div; they wear the
          scope through the skin instead. */}
      <RadarPortalSkin>
        {/* Empty states: orb, one sentence, one action (round 3). */}
        <RadarSurfaceSkin>{children}</RadarSurfaceSkin>
      </RadarPortalSkin>
      {/* Toasts: the small dark Radar pill while this scope is on screen. */}
      <RadarToastSkin />
    </div>
  );
}
