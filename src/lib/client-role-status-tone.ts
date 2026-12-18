// One status palette for role dots and bars (QA round 3, item 14: green bars
// on Overview, blue on Roles, dot colours that differed between workspaces).
//
//   progress → blue   the search is running (Active)
//   setup    → hollow  not running yet (Draft, Under review)
//   paused   → amber
//   closed   → grey    (Closed, Archived)
//
// Keyed on the client status every surface already shows, falling back to the
// raw role status, so the same role has the same colour wherever it appears.
// Pure module, safe on both sides.

export type RoleStatusTone = "progress" | "setup" | "paused" | "closed";

const SETUP = new Set(["draft", "under_review", "review", "submitted", "needs_clarification"]);
const PAUSED = new Set(["paused", "on_hold"]);
const CLOSED = new Set(["closed", "archived", "filled", "cancelled"]);

export function roleStatusTone(input: {
  status?: string | null;
  clientStatusKey?: string | null;
}): RoleStatusTone {
  const raw = String(input.status ?? "").trim().toLowerCase();
  // An archived role is grey whatever its pipeline says.
  if (raw === "archived") return "closed";
  const key = String(input.clientStatusKey ?? raw).trim().toLowerCase();
  if (PAUSED.has(key)) return "paused";
  if (CLOSED.has(key)) return "closed";
  if (SETUP.has(key) || raw === "draft") return "setup";
  return "progress";
}
