/**
 * The roles offered by "Assign to role" on the candidate list: every active
 * one, including roles with no candidates yet. The client's name is part of
 * the label because two clients can hire for the same title.
 */
type RoleRow = {
  id?: string | null;
  title?: string | null;
  status?: string | null;
  organizations?: { name?: string | null } | null;
};

export function assignableRoles(rows: readonly RoleRow[]): Array<{ id: string; title: string }> {
  return rows
    .filter((r) => r.id && r.title && r.status === "active")
    .map((r) => {
      const client = r.organizations?.name?.trim();
      return { id: r.id as string, title: client ? `${r.title} · ${client}` : (r.title as string) };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}
