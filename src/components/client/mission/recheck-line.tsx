import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useClientExperienceV2 } from "@/hooks/use-client-experience-v2";

/**
 * "Being re-checked" on the candidate header. Review 18 Dec, round 3: with the
 * new look the long paragraph in the header becomes one short line, and the
 * reason and what happens next open from a "Why?" button (a popover, so it
 * works on touch too). With the new look off: today's paragraph.
 */
export function RecheckLine({ explanation }: { explanation: { line: string } | null }) {
  const v2 = useClientExperienceV2();
  if (!explanation) return null;
  return <RecheckLineView explanation={explanation} v2={v2} />;
}

export function RecheckLineView({ explanation, v2 }: { explanation: { line: string }; v2: boolean }) {
  if (!v2) {
    return (
      <p className="mt-1 text-xs text-muted-foreground" data-testid="recheck-explanation">
        <span className="font-medium text-foreground">Being re-checked: </span>
        {explanation.line}
      </p>
    );
  }
  return (
    <p
      className="mt-1 flex items-center gap-1.5 text-xs"
      style={{ color: "var(--mc-muted)" }}
      data-testid="recheck-explanation"
    >
      <span>Being re-checked.</span>
      <Popover>
        <PopoverTrigger asChild>
          <button type="button" className="mc-link-quiet font-medium" aria-label="Why is this being re-checked?">
            Why?
          </button>
        </PopoverTrigger>
        <PopoverContent className="tf-mc max-w-xs text-sm" align="start">
          {explanation.line}
        </PopoverContent>
      </Popover>
    </p>
  );
}
