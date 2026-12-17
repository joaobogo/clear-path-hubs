/**
 * One place decides where a notification row may point.
 *
 * The client workspace must never render an /admin/ URL: those pages list
 * every client's data and a client user cannot open them. Instead of dropping
 * the link (a dead row), we map the admin path onto the client-side page for
 * the same record, using the notification's own entity reference.
 */

export type LinkableNotification = {
  event_type?: string | null;
  link_path: string | null;
  entity_type?: string | null;
  entity_id?: string | null;
};

const ADMIN_PREFIX = "/admin/";

function clientPathForEntity(n: LinkableNotification): string | null {
  const id = n.entity_id ?? null;
  switch (n.entity_type) {
    case "candidate_match":
      return id ? `/client/candidates/${id}` : "/client/candidates";
    case "position":
      return id ? `/client/positions/${id}` : "/client/roles";
    case "application":
      return "/client/candidates";
    case "organization":
      return "/client/account";
    default:
      return null;
  }
}

/** True when this path must not be rendered inside the client workspace. */
export function isAdminPath(path: string | null | undefined): boolean {
  return !!path && (path === "/admin" || path.startsWith(ADMIN_PREFIX));
}

/**
 * Returns a client-safe path for a notification, or null when nothing safe can
 * be derived (the row then renders without a link).
 */
export function resolveClientNotificationLink(n: LinkableNotification): string | null {
  const path = n.link_path?.trim() || null;
  if (path && !isAdminPath(path)) return path;
  // Admin path (or no path at all): fall back to the client page for the record.
  return clientPathForEntity(n);
}

/**
 * Splits a stored link ("/client/positions/x?tab=a#information-needed") into
 * what the router's <Link> takes. The hash used to stay glued to the path, so
 * a link with a #section matched no route.
 */
export function toRouterLink(path: string): {
  to: string;
  search?: Record<string, string>;
  hash?: string;
} {
  const h = path.indexOf("#");
  const hash = h === -1 ? undefined : path.slice(h + 1) || undefined;
  const beforeHash = h === -1 ? path : path.slice(0, h);
  const q = beforeHash.indexOf("?");
  if (q === -1) return hash ? { to: beforeHash, hash } : { to: beforeHash };
  const search: Record<string, string> = {};
  new URLSearchParams(beforeHash.slice(q + 1)).forEach((value, key) => {
    search[key] = value;
  });
  return { to: beforeHash.slice(0, q), search, ...(hash ? { hash } : {}) };
}
