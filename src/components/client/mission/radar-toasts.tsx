import { useEffect } from "react";
import { setToastSkin, type ToastSkin } from "@/components/ui/toast-skin";

/**
 * Radar toasts (QA 18 Dec round 3, #9): with the new look on, a toast is a
 * small dark pill at the bottom centre with a 16px orb dot, never a boxed
 * card in the corner. It sits above the phone's sticky action bar and above
 * the candidate and compare bars, so it never covers a button
 * (mission-control.css, "round 3 · states"). No close cross: it leaves on
 * its own or with a swipe. Errors keep their longer stay and get an amber
 * dot, not red: red is kept for destructive actions.
 *
 * The toaster lives in the root layout, outside .tf-mc, so the look comes in
 * through the toast skin while MissionControlScope is mounted.
 */
function Dot(props: { tone: "success" | "info" | "warning" | "error" | "loading" }) {
  return <span className="mc-toast-orb" data-tone={props.tone} aria-hidden="true" />;
}

export const RADAR_TOAST_SKIN: ToastSkin = {
  className: "tf-mc mc-toaster",
  position: "bottom-center",
  richColors: false,
  closeButton: false,
  expand: false,
  visibleToasts: 3,
  gap: 8,
  offset: { bottom: 24 },
  mobileOffset: { bottom: 92, left: 16, right: 16 },
  icons: {
    success: <Dot tone="success" />,
    info: <Dot tone="info" />,
    warning: <Dot tone="warning" />,
    error: <Dot tone="error" />,
    loading: <Dot tone="loading" />,
  },
  toastOptions: {
    unstyled: false,
    classNames: {
      toast: "mc-toast",
      title: "mc-toast__title",
      description: "mc-toast__desc",
      actionButton: "mc-toast__action",
      cancelButton: "mc-toast__cancel",
    },
  },
};

/** Lays the Radar look over the app's toaster while it is mounted. */
export function RadarToastSkin() {
  useEffect(() => setToastSkin(RADAR_TOAST_SKIN), []);
  return null;
}
