/**
 * The role name a "Role blueprint ready" notification or email uses (QA M6).
 *
 * The client's own role title (positions.title) always wins: the blueprint's
 * title is read from the job description, and naming the JD's job ("Senior
 * Data Engineer") for a role the client called "Ops Manager (review run)"
 * pointed at the wrong role. The blueprint title is only a last resort.
 */
export function blueprintReadyRoleTitle(
  positionTitle: string | null | undefined,
  inputTitle?: string | null,
  blueprintTitle?: string | null,
): string {
  for (const t of [positionTitle, inputTitle, blueprintTitle]) {
    const v = typeof t === "string" ? t.trim() : "";
    if (v) return v;
  }
  return "your role";
}

export function blueprintReadyNotificationTitle(roleTitle: string): string {
  return `Role blueprint ready — ${roleTitle}`;
}
