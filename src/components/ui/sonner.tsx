import { Toaster as Sonner } from "sonner";
import { useToastSkin } from "./toast-skin";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  // A screen may lay its own look over the toaster while it is mounted
  // (toast-skin.ts); its props win over the root's. None: unchanged.
  const skin = useToastSkin();
  return (
    <Sonner
      className="toaster group"
      // Toasts are transient confirmations, not banners: they auto-dismiss
      // after 5s (errors get a little longer) and stay manually dismissable.
      duration={5000}
      closeButton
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
    />
  );
};

export { Toaster };
