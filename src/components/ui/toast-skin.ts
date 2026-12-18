import { useSyncExternalStore } from "react";
import type { ComponentProps } from "react";
import type { Toaster as Sonner } from "sonner";

/**
 * Props a screen can lay over the app's one toaster while it is mounted.
 *
 * The toaster lives in the root layout, outside any screen's wrapper, so a
 * wrapper's scoped CSS and React context never reach it. A screen that wants
 * its own toast look registers a skin here for as long as it is on screen
 * (useToastSkinWhileMounted); with none registered the toaster renders
 * exactly as before.
 */
export type ToastSkin = Partial<ComponentProps<typeof Sonner>>;

// A stack: two screens that both register (a wrapper inside a wrapper) keep
// the skin until the last one leaves.
const stack: Array<{ skin: ToastSkin }> = [];
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

/** Register a skin; returns the function that removes it again. */
export function setToastSkin(skin: ToastSkin): () => void {
  const entry = { skin };
  stack.push(entry);
  emit();
  return () => {
    const i = stack.indexOf(entry);
    if (i === -1) return;
    stack.splice(i, 1);
    emit();
  };
}

export function getToastSkin(): ToastSkin | null {
  return stack.length ? stack[stack.length - 1].skin : null;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The skin currently registered, or null. Always null on the server. */
export function useToastSkin(): ToastSkin | null {
  return useSyncExternalStore(subscribe, getToastSkin, () => null);
}
