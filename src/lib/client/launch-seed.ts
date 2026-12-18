import type { QueryClient } from "@tanstack/react-query";
import { planChannelsFromBlueprint } from "@/lib/client/launch-orbit";

/**
 * What the launch page can show before its own read lands (QA 18 Dec round 3:
 * Deploy → Launch took 7.2 s, 5.9 s of it a skeleton). The editor that just
 * sent the role keeps the full role in the query cache under
 * ["client-position-edit", id]; the launch page reads it, without a request,
 * to draw its header, role line and planned channels at once.
 *
 * `justSent` is true when that copy is of a role that was still being written
 * or is waiting for review (draft, needs clarification, submitted): the editor
 * sends such a role here on Deploy, so the shell may say "Well received."
 * before the role's own status arrives. A live role's copy shows a neutral
 * header. Pure apart from the cache read.
 */
export type LaunchSeed = {
  title: string | null;
  companyName: string | null;
  planChannels: string[];
  justSent: boolean;
};

/** Statuses a role has when the editor's Deploy brings it here. */
const SENT_FROM = new Set(["draft", "needs_clarification", "submitted", "under_review"]);

export function launchSeedFrom(data: unknown, positionId: string): LaunchSeed | null {
  const row = (data ?? null) as {
    id?: unknown;
    title?: unknown;
    status?: unknown;
    blueprint?: unknown;
    organizations?: { name?: unknown } | null;
  } | null;
  if (!row || row.id !== positionId) return null;
  const title = typeof row.title === "string" && row.title.trim() ? row.title.trim() : null;
  const company =
    row.organizations && typeof row.organizations.name === "string" && row.organizations.name.trim()
      ? row.organizations.name.trim()
      : null;
  return {
    title,
    companyName: company,
    planChannels: planChannelsFromBlueprint(row.blueprint),
    justSent: SENT_FROM.has(String(row.status ?? "")),
  };
}

export function launchSeedFromCache(qc: QueryClient, positionId: string): LaunchSeed | null {
  return launchSeedFrom(qc.getQueryData(["client-position-edit", positionId]), positionId);
}
