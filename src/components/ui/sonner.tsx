import { Toaster as Sonner } from "sonner";
import { useToastSkin } from "./toast-skin";
import { useToastPolicy } from "./toast-policy";

type ToasterProps = React.ComponentProps<typeof Sonner>;

function bottomOf(offset: unknown, fallback: number): number {
  if (typeof offset === "number") return offset;
  if (typeof offset === "string") return Number.parseFloat(offset) || fallback;
  if (offset && typeof offset === "object" && "bottom" in offset) {
    return bottomOf((offset as { bottom?: unknown }).bottom, fallback);
  }
  return fallback;
}

const Toaster = ({ ...props }: ToasterProps) => {
  // A screen may lay its own look over the toaster while it is mounted
  // (toast-skin.ts); its props win over the root's. None: unchanged.
  const skin = useToastSkin();
  const merged = { ...props, ...(skin ?? {}) };
  // One toast at a time, 6 s with an action, and never over a button
  // (toast-policy.ts, QA 18 Dec round 3, spec 2). The measured offset is laid
  // over the skin's while a toast is on screen.
  const lift = useToastPolicy({
    position: merged.position,
    base: bottomOf(merged.offset, 24),
    mobileBase: bottomOf(merged.mobileOffset, 16),
    toastWidth: skin ? 420 : 356,
    toastHeight: skin ? 44 : 56,
  });
  const measured =
    lift == null
      ? {}
      : {
          offset: { ...objectOffset(merged.offset), bottom: lift },
          mobileOffset: { ...objectOffset(merged.mobileOffset), bottom: lift },
          className: [merged.className, "toaster-measured"].filter(Boolean).join(" "),
        };
  return (
    <Sonner
      className="toaster group"
      // Toasts are transient confirmations, not banners: they auto-dismiss
      // after 5s (errors get a little longer) and stay manually dismissable.
      duration={5000}
      closeButton
      visibleToasts={1}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      richColors
      {...props}
      {...(skin ?? {})}
      {...measured}
    />
  );
};

function objectOffset(offset: unknown): Record<string, number | string> {
  return offset && typeof offset === "object" ? (offset as Record<string, number | string>) : {};
}

export { Toaster };
