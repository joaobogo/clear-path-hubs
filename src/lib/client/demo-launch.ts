/**
 * Demo mode (build spec section 9C), the pure part. The demo workspace is the
 * one organization flagged is_demo; the existing is_demo filters already keep
 * its data out of staff rollups, so a demo role never mixes with client data.
 */

/** True only for a row that says is_demo = true. Anything else is not a demo. */
export function isDemoWorkspace(org: { is_demo?: boolean | null } | null | undefined): boolean {
  return org?.is_demo === true;
}

/** The sample role "Run demo launch" creates. A fictional brief, no real company. */
export const DEMO_SAMPLE_ROLE = {
  title: "Senior IP Attorney",
  location: "United States",
  work_model: "remote" as const,
  description: [
    "We are hiring a Senior IP Attorney to lead patent prosecution and IP strategy for a growing technology portfolio.",
    "",
    "What you will do:",
    "- Draft and prosecute utility patent applications in software and electronics.",
    "- Advise product teams on freedom to operate and invention capture.",
    "- Manage outside counsel and the patent budget.",
    "- Lead licensing and IP diligence on partnerships.",
    "",
    "Must have:",
    "- JD and active bar membership in a US state.",
    "- Registered to practise before the USPTO.",
    "- 7+ years of patent prosecution experience.",
    "- Technical degree in computer science, electrical engineering or physics.",
    "- Experience managing outside counsel.",
    "- Clear written English for client-facing opinions.",
    "",
    "Nice to have: in-house experience, licensing negotiations, PTAB proceedings.",
    "",
    "Salary: USD 210,000 to 250,000 a year plus bonus. Fully remote within the US.",
  ].join("\n"),
};

/** The demo replay plays stored timestamps back at this speed. */
export const DEMO_REPLAY_SPEED = 10;
