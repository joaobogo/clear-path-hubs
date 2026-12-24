import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, Link2 } from "lucide-react";
import type { ClientCandidateDTO } from "@/lib/client-kpi.server";
import { UnicornMarker } from "@/components/unicorn-marker";
import { ShareShortlistDialog } from "@/components/client/share-shortlist-dialog";
import {
  MUST_HAVE_DOT,
  MUST_HAVE_STATE_LABEL,
  mustHaveEvidence,
  mustHaveTally,
  shareWhySummary,
  visibleEvidence,
  type MustHaveEvidence,
} from "./evidence-card-model";

/**
 * Wave 5 · "Why this score" (client candidate profile, switch on). One
 * elevation-1 card under the score hero: each must-have with a small status
 * dot and the exact passage that backs it, strongest first, folded to four.
 * "Share why" copies a plain-text summary; editors can also create a
 * read-only link for this one candidate with the existing share links.
 * Nothing is emailed or sent.
 */
export function EvidenceCard({
  candidate,
  orgId,
  canCreateLink,
}: {
  candidate: ClientCandidateDTO;
  orgId?: string | null;
  /** Editors only: shortlist links are written by org editors. */
  canCreateLink?: boolean;
}) {
  const items = useMemo(() => mustHaveEvidence(candidate), [candidate]);
  const [expanded, setExpanded] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  if (!candidate.fit.assessed || items.length === 0) return null;

  const { shown, hidden } = visibleEvidence(items, expanded);
  const tally = mustHaveTally(items);
  const name = candidate.candidate.display_name;
  const role = candidate.position?.title ?? null;

  const copySummary = async () => {
    const text = shareWhySummary({
      name,
      role,
      score: candidate.score,
      band: candidate.fit.assessed ? candidate.fit.headline : null,
      assessed: candidate.fit.assessed,
      unicorn: candidate.unicorn,
      items,
      profileUrl: typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : null,
    });
    if (await copyText(text)) toast.success("Copied — paste it anywhere.");
    else toast.error("We couldn't copy the summary. Please try again.");
  };

  return (
    <section className="mc-card mc-why p-5 sm:p-6" aria-labelledby="why-score-heading" data-evidence-card="true">
      <div className="mc-why__head">
        <div className="min-w-0">
          <h3 id="why-score-heading" className="mc-why__title">
            Why this score
            <UnicornMarker unicorn={candidate.unicorn} />
          </h3>
          {tally ? <p className="mc-why__tally">{tally}</p> : null}
        </div>
        <div className="mc-why__actions">
          <button type="button" className="mc-btn mc-btn--secondary" onClick={copySummary} data-qa-action="share-why">
            <Copy className="h-4 w-4" aria-hidden="true" /> Share why
          </button>
          {canCreateLink && orgId ? (
            <button
              type="button"
              className="mc-btn mc-btn--secondary"
              onClick={() => setLinkOpen(true)}
              title={`Create a read-only link to ${name}'s profile`}
            >
              <Link2 className="h-4 w-4" aria-hidden="true" /> Share link
            </button>
          ) : null}
        </div>
      </div>

      <ul className="mc-why__list" aria-label="Must-haves and the evidence for each">
        {shown.map((m) => (
          <EvidenceLine key={m.id} item={m} />
        ))}
      </ul>

      {items.length > 4 ? (
        <button
          type="button"
          className="mc-why__more"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {hidden > 0 ? `Show all ${items.length}` : "Show fewer"}
        </button>
      ) : null}

      {linkOpen && orgId ? (
        <ShareShortlistDialog
          open={linkOpen}
          onOpenChange={setLinkOpen}
          orgId={orgId}
          positionId={candidate.position?.id ?? null}
          matchIds={[candidate.match_id]}
          names={[name]}
          suggestedTitle={role ? `${name} for ${role}` : name}
        />
      ) : null}
    </section>
  );
}

export function EvidenceLine({ item }: { item: MustHaveEvidence }) {
  return (
    <li className="mc-why__item" data-state={item.state}>
      <div className="mc-why__req">
        <span className="mc-why__name">{item.requirement}</span>
        <span className="mc-why__status">
          <span className="mc-why__dot" data-tone={MUST_HAVE_DOT[item.state]} aria-hidden="true" />
          {MUST_HAVE_STATE_LABEL[item.state]}
        </span>
      </div>
      {item.quote ? (
        <blockquote className="mc-why__quote">
          <p>“{item.quote}”</p>
          {item.source ? <footer className="mc-why__source">{item.source}</footer> : null}
        </blockquote>
      ) : item.recruiterVerified ? (
        <p className="mc-why__source">Confirmed by our recruiter</p>
      ) : item.note ? (
        <p className="mc-why__source" data-evidence-note="true">
          {item.note}
        </p>
      ) : null}
    </li>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the textarea copy */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
