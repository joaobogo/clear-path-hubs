/**
 * The Setup wizard's "Your configuration" rows (QA M8).
 *
 * The step list ticks a step from deriveOnboardingCompletion; these rows used
 * to print their own reading of the role ("Role summary — Not confirmed") next
 * to a step marked Done, because a live role counts every setup step as done
 * whichever route it took. One rule now: a row's word and its tick come from
 * the same facts, so they can never disagree.
 *
 * Client-safe: pure functions over the wizard's loaded state.
 */
export type ReviewRowValue = { value: string; done: boolean };

/**
 * Role summary. Confirmed in the wizard reads "Confirmed"; a role that went
 * live another way (intake, our team) had its summary agreed then.
 */
export function roleSummaryReviewRow(
  position: { blueprint_confirmed_at?: string | null } | null | undefined,
  stepDone: boolean,
): ReviewRowValue {
  if (position?.blueprint_confirmed_at) return { value: "Confirmed", done: true };
  if (position && stepDone) return { value: "Agreed when the role went live", done: true };
  return { value: "Not confirmed", done: false };
}

/**
 * Sign-off choices. Chosen in the wizard reads "Configured"; a live role with
 * no choices recorded runs on the standard sign-offs (candidate review always
 * applies and cannot be switched off).
 */
export function oversightReviewRow(
  position: { oversight?: Record<string, boolean> | null } | null | undefined,
  stepDone: boolean,
): ReviewRowValue {
  const keys = position?.oversight ? Object.keys(position.oversight).length : 0;
  if (position && keys > 0) return { value: "Configured", done: true };
  if (position && stepDone) return { value: "Standard sign-offs", done: true };
  return { value: "Not configured", done: false };
}

/**
 * How contact details actually reach the client: they come with a candidate
 * when our team approves that candidate for the role (published matches are
 * contact-released at publish), never before.
 */
export const CONTACT_DETAILS_SENTENCE =
  "Candidates appear here only after our review, with their contact details.";
