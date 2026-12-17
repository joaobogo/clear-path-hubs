/**
 * Client experience v2 ("mission control") switch, build spec v2 section 3.1.
 *
 * One boolean per workspace, organizations.client_experience_v2, default off.
 * The read must never be the thing that breaks a client's workspace: before the
 * migration is applied the column does not exist, and any error at all reads as
 * "off", so the client keeps today's screens. A missing column is logged once
 * per server process, not once per page load.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyClient = any;

export type ResolveWorkspace = (
  supabase: AnyClient,
  userId: string,
  orgId: string,
) => Promise<{ active?: { organization_id: string } | null }>;

let warnedMissingColumn = false;
let warnedReadError = false;

/** Test hook: lets a test observe the log-once behaviour from a clean slate. */
export function __resetExperienceFlagWarnings() {
  warnedMissingColumn = false;
  warnedReadError = false;
}

export function isMissingColumnError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { code?: string; message?: string };
  if (e.code === "42703" || e.code === "PGRST204") return true;
  return /client_experience_v2/.test(e.message ?? "") && /does not exist|could not find/i.test(e.message ?? "");
}

/**
 * Reads the switch for `orgId` as `userId` sees it.
 *
 * Access goes through the same resolver getClientContext uses, so a caller who
 * cannot open the workspace cannot learn its setting either, and a request for
 * another organisation (one the caller is not a member of, and the caller is
 * not staff) reads as off rather than as an error.
 */
export async function readClientExperienceFlag(opts: {
  supabase: AnyClient;
  userId: string;
  orgId: string;
  resolve: ResolveWorkspace;
}): Promise<{ v2: boolean }> {
  try {
    const { active } = await opts.resolve(opts.supabase, opts.userId, opts.orgId);
    if (!active || active.organization_id !== opts.orgId) return { v2: false };
    const { data, error } = await opts.supabase
      .from("organizations")
      .select("client_experience_v2")
      .eq("id", opts.orgId)
      .maybeSingle();
    if (error) {
      if (isMissingColumnError(error)) {
        if (!warnedMissingColumn) {
          warnedMissingColumn = true;
          console.warn(
            "[client-experience] organizations.client_experience_v2 is missing; apply migration 0021. Every workspace stays on today's screens until then.",
          );
        }
      } else if (!warnedReadError) {
        warnedReadError = true;
        console.warn("[client-experience] flag read failed; showing today's screens", error);
      }
      return { v2: false };
    }
    return { v2: (data as { client_experience_v2?: unknown } | null)?.client_experience_v2 === true };
  } catch (err) {
    if (!warnedReadError) {
      warnedReadError = true;
      console.warn("[client-experience] flag read failed; showing today's screens", err);
    }
    return { v2: false };
  }
}
