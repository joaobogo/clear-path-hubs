import { createContext, useContext } from "react";

/**
 * Extra classes for content that Radix renders in a portal (dialogs, alert
 * dialogs, select menus, dropdown menus).
 *
 * Portalled content is attached to <body>, outside whatever wrapper styles a
 * screen, so a wrapper's scoped CSS never reaches it. React context does
 * still reach it, so a screen can provide a skin here and every dialog and
 * menu opened from inside it wears those classes. No provider: no classes,
 * the components render exactly as before.
 */
export type PortalSkin = {
  /** Dialog and alert dialog panels. */
  dialog?: string;
  /** Dialog and alert dialog titles. */
  title?: string;
  /** Select and dropdown menu panels. */
  menu?: string;
};

export const PortalSkinContext = createContext<PortalSkin | null>(null);

/** The class for one kind of portalled content, or undefined when unskinned. */
export function usePortalSkin(kind: keyof PortalSkin): string | undefined {
  return useContext(PortalSkinContext)?.[kind] || undefined;
}
