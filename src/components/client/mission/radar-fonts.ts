/**
 * Preload for the Radar display face (QA 18 Dec round 3: the draft page's H1
 * painted in the fallback font and then swapped, a visible jump).
 *
 * The self-hosted faces in mission-control.css are only fetched once an
 * element uses them, so the first heading started the download and painted
 * in the fallback meanwhile. On client pages the document now asks for the
 * two heading weights up front, while the app frame is still showing, so the
 * heading's first paint is already in its own face. Latin only (13 KB each);
 * public pages never carry it.
 */
export const RADAR_DISPLAY_FONT_FILES = [
  "/fonts/mission-control/space-grotesk-latin-600-normal.woff2",
  "/fonts/mission-control/space-grotesk-latin-700-normal.woff2",
] as const;

export function isClientPagePath(pathname: string): boolean {
  return /^\/client(?:\/|$)/i.test(pathname);
}

export function radarFontPreloadLinks(pathname: string) {
  if (!isClientPagePath(pathname)) return [];
  return RADAR_DISPLAY_FONT_FILES.map((href) => ({
    rel: "preload",
    as: "font",
    type: "font/woff2",
    href,
    crossOrigin: "anonymous" as const,
  }));
}
