/**
 * Cold-load speed (wave 5, "Signing you in…" for 4–10 s).
 *
 * getClientContext gates the whole client workspace on a full page load. It
 * used to make three Supabase round trips one after the other from the edge
 * worker: memberships (+ profile), then the parent workspace's name, a
 * "has any role" probe and the demo flag; the layout also sent a second
 * request (getClientExperienceBoot) that re-did the memberships read and then
 * read the look switch. Every one of those reads takes a few milliseconds in
 * the database; the time was the round trips.
 *
 * Now the extra fields ride on the memberships read itself, as PostgREST
 * embeds under the caller's own token (the same row-level security as the
 * separate reads had), so the context is one round trip and carries the
 * look switch too. Pure, so it is unit-tested in node.
 */

/** The organization columns every caller of resolveContext gets. */
export const ORG_CONTEXT_COLUMNS =
  "id, name, industry, parent_organization_id, logo_url, brand_display_name, brand_primary_color, brand_accent_color";

/**
 * What getClientContext adds on top: the demo flag, the look switch, the
 * parent workspace's name (many-to-one on parent_organization_id) and at most
 * one role id (the embed is limited to one row per workspace).
 */
export const ORG_BOOT_COLUMNS =
  "is_demo, client_experience_v2, parent:parent_organization_id(name), positions(id)";

export function orgSelectColumns(withBoot: boolean): string {
  return withBoot ? `${ORG_CONTEXT_COLUMNS}, ${ORG_BOOT_COLUMNS}` : ORG_CONTEXT_COLUMNS;
}

export type ContextBootExtras = {
  parentName: string | null;
  /** null = unknown (keeps the welcome tour closed, as before). */
  hasRoles: boolean | null;
  /** null = unknown (the demo bar reads it itself). */
  isDemo: boolean | null;
  /** null = unknown (the layout then asks for the switch as before). */
  experienceV2: boolean | null;
};

/**
 * Reads the embedded fields off the active workspace's organization row.
 * Returns null when they are not there (the embed was not asked for, or the
 * read fell back to the plain select), so the caller does the separate reads.
 */
export function bootExtrasFrom(org: unknown): ContextBootExtras | null {
  if (!org || typeof org !== "object") return null;
  const o = org as Record<string, unknown>;
  if (!("is_demo" in o) || !("positions" in o)) return null;
  const parent = o.parent as { name?: unknown } | null | undefined;
  const parentId = o.parent_organization_id;
  return {
    parentName: parentId && parent && typeof parent.name === "string" ? parent.name : null,
    hasRoles: Array.isArray(o.positions) ? o.positions.length > 0 : null,
    isDemo: o.is_demo === true,
    experienceV2:
      "client_experience_v2" in o ? o.client_experience_v2 === true : null,
  };
}
