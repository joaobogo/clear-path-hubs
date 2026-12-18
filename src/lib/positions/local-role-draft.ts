// The role editor keeps unsaved edits in this browser (localStorage) so a
// closed tab does not lose them. These rules decide when that copy is worth
// offering back. Pure module: the editor passes in what it read.

export function roleDraftStorageKey(positionId: string): string {
  return `taasflow.position-draft.${positionId}`;
}

export type StoredRoleDraft<S> = { savedAt: number; state: S };

/** The stored copy, or null when there is none or it cannot be read. */
export function parseStoredRoleDraft<S>(raw: string | null | undefined): StoredRoleDraft<S> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredRoleDraft<S>> | null;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.state ||
      typeof parsed.state !== "object"
    ) {
      return null;
    }
    const savedAt =
      typeof parsed.savedAt === "number" && Number.isFinite(parsed.savedAt) ? parsed.savedAt : 0;
    return { savedAt, state: parsed.state as S };
  } catch {
    return null;
  }
}

/** JSON with object keys sorted, so key order never makes two equal forms differ. */
export function stableStringify(value: unknown): string {
  return JSON.stringify(value, (_key, v: unknown) => {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      return Object.fromEntries(
        Object.keys(v as Record<string, unknown>)
          .sort()
          .map((k) => [k, (v as Record<string, unknown>)[k]]),
      );
    }
    return v;
  });
}

/**
 * Offer "Restore draft" only for edits that were never saved: not when the
 * stored copy matches what the role already holds, and not when the role was
 * saved after the copy was written (a save or a submit since then wins).
 */
export function shouldOfferStoredRoleDraft<S>({
  draft,
  saved,
  roleUpdatedAt,
}: {
  draft: StoredRoleDraft<S> | null;
  saved: S;
  roleUpdatedAt?: string | null;
}): boolean {
  if (!draft) return false;
  if (stableStringify(draft.state) === stableStringify(saved)) return false;
  const updated = roleUpdatedAt ? Date.parse(roleUpdatedAt) : Number.NaN;
  if (Number.isFinite(updated) && (!draft.savedAt || draft.savedAt <= updated)) return false;
  return true;
}
