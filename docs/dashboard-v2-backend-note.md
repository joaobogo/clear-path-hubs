# Dashboard v2: what D5 and D8 need on the server (for John)

Nothing server-side has been changed. The spec says to ask before touching it, so this note lists what already exists and what is missing.

## D8: candidate feedback to our team

**Already exists (no server change made):**
- The client "feedback" action is saved in `client_decisions` (decision `feedback`, note plus signals), tied to the candidate match.
- Staff see it in the admin decision backlog and on the portfolio health table.
- It does not re-score anyone.

**Done on the client side:** "Give feedback" is now a visible button beside the stage actions on every stage. Before, it was hidden in the "More" menu.

**Open question, needs a server change if you want it:** the spec says "as a message to our team". Today the feedback is a decision record, not a message in the client's conversation thread. If it should also appear in Messages, the feedback action needs to post into the role's conversation (one small addition in `client-decisions.functions.ts`). Yes or no?

## D5: sign-in link and digest

**Already exists:**
- A weekly client digest: `src/lib/digest/weekly-digest.server.ts`, run by `/api/public/digest/weekly` on the cron. It is per role, gated by each user's `pref_weekly_summary` setting, and links to `/client`.
- Magic links are only minted by staff tools: team invites and the persona login.

**Missing, needs server work:**
1. **Email sign-in link on /login.** This needs a "Email me a sign-in link" path, using Supabase `signInWithOtp` with `shouldCreateUser: false` so it cannot create accounts. It changes the sign-in flow, which the rules say must go to you first.
2. **Digest links straight to Compare.** Each role line in the digest would link to `/client/positions/<id>`, where the top 3 are already pre-selected for Compare. This is a template change only.
3. **"On delivery" digest.** Today the digest is weekly only. Sending one when new candidates are delivered needs a new trigger and preference. Also needs your call.

Please say which of D5.1, D5.2, D5.3 and the D8 message to build.
