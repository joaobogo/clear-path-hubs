/**
 * Screen 6 · "Deep Search Radar is listening" strip (spec section 8). Up to
 * four live numbers, each omitted when its source is unavailable:
 *  - reached / replies: getOutreachSpine for the role (people_contacted,
 *    people_replied), only when a role is selected and the spine has it;
 *  - scored: candidates in the list with a published score;
 *  - reviewed: candidates whose human_review says reviewed (omitted at 0).
 */
export const LISTENING_TITLE = "Deep Search Radar is listening";
export const LISTENING_SENTENCE =
  "New replies are scored as they land. You'll get a notification when your list changes.";

export type ListeningNumber = { key: string; label: string; value: number; hint: string };

export function listeningNumbers(input: {
  rows: ReadonlyArray<{ score?: number | null; human_review?: { reviewed?: boolean | null } | null }> | null;
  spineRole: { people_contacted?: number | null; people_replied?: number | null } | null;
}): ListeningNumber[] {
  const out: ListeningNumber[] = [];
  const s = input.spineRole;
  if (s && typeof s.people_contacted === "number") {
    out.push({ key: "reached", label: "Reached", value: s.people_contacted, hint: "People contacted for this role across every channel" });
  }
  if (s && typeof s.people_replied === "number") {
    out.push({ key: "replies", label: "Replies", value: s.people_replied, hint: "People who replied to our outreach for this role" });
  }
  if (input.rows) {
    out.push({
      key: "scored",
      label: "Scored",
      value: input.rows.filter((r) => typeof r.score === "number").length,
      hint: "Candidates here with a published fit score",
    });
    // Shown only when the review record has it: "Reviewed 0" beside a list
    // of shortlisted and hired candidates read as a contradiction (QA 17 Dec),
    // because not every reviewed candidate carries the flag.
    const reviewed = input.rows.filter((r) => r.human_review?.reviewed === true).length;
    if (reviewed > 0) {
      out.push({
        key: "reviewed",
        label: "Reviewed",
        value: reviewed,
        hint: "Candidates a senior recruiter has reviewed",
      });
    }
  }
  return out.slice(0, 4);
}

/** "Your top 6 · Senior IP Attorney"; null when no role is selected or nothing is listed. */
export function topTitle(
  count: number,
  roleTitle: string | null | undefined,
  notRecommended = 0,
): string | null {
  if (!roleTitle || count <= 0) return null;
  // "Your top 15" over a list that includes "Not recommended" candidates is
  // not a top anything (QA 17 Dec): say what the list is instead.
  if (notRecommended > 0) return `Your ${count} candidates · ${roleTitle}`;
  return `Your top ${count} · ${roleTitle}`;
}
