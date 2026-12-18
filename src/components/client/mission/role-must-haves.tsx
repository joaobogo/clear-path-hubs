import { briefCriteria } from "@/lib/positions/brief-criteria";
import { Card } from "./card";

/** Same words as the brief and the editor (MUST_HAVE_SCORED_NOTE). */
const SCORED_NOTE = "Candidates are scored against these.";

/**
 * The live role's must-haves, visible on the role overview (review 18 Dec,
 * round 3: "Candidates are scored against these." sat only in the collapsed
 * Details, so a client never saw what the scores are measured against).
 * Compact: the labels as quiet tags and the one note, read with the same
 * reader as the brief (briefCriteria). Nothing when there are none.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function RoleMustHaves({ position }: { position: any }) {
  const items = briefCriteria(position).mustHaves;
  if (items.length === 0) return null;
  return (
    <Card className="px-4 py-3 sm:px-5" aria-labelledby="role-must-haves" data-testid="role-must-haves">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="role-must-haves" className="text-sm font-semibold" style={{ color: "var(--mc-text)" }}>
          Must-haves
        </h2>
        <p className="text-xs" style={{ color: "var(--mc-muted)" }}>
          {SCORED_NOTE}
        </p>
      </div>
      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Must-haves">
        {items.map((s, i) => (
          <li key={`${i}-${s}`} className="mc-tag-quiet">
            {s}
          </li>
        ))}
      </ul>
    </Card>
  );
}
