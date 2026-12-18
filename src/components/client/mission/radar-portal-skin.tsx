import type { ReactNode } from "react";
import { PortalSkinContext, type PortalSkin } from "@/components/ui/portal-skin";

/**
 * Radar look for dialogs and menus (review 18 Dec: the Share shortlist dialog,
 * the Archive / Delete / "Can't delete" confirmations, select menus and the
 * user menu still wore the old style).
 *
 * Radix renders those in a portal on <body>, outside the .tf-mc wrapper, so
 * the scoped CSS never reached them. Every dialog and menu opened from inside
 * MissionControlScope (switch on) now carries the scope itself, like the
 * notifications panel does. Only classes: layout and behaviour are untouched,
 * and with the switch off there is no provider, so nothing changes.
 */
export const RADAR_PORTAL_SKIN: Required<PortalSkin> = {
  dialog: "tf-mc mc-portal mc-portal--dialog",
  title: "mc-portal__title",
  menu: "tf-mc mc-portal mc-portal--menu",
};

export function RadarPortalSkin({ children }: { children: ReactNode }) {
  return <PortalSkinContext.Provider value={RADAR_PORTAL_SKIN}>{children}</PortalSkinContext.Provider>;
}
