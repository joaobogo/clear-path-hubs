import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { setupIntroText } from "@/lib/onboarding/onboarding-steps";
import { getOnboardingState } from "@/lib/onboarding.functions";

/**
 * The Setup page's intro line. Reads the wizard's own cached state (same key
 * and server function), so it adds no fetch; if that read fails it keeps the
 * default line, and the wizard below owns the error and retry.
 */
export function SetupIntro() {
  const fetchState = useServerFn(getOnboardingState);
  const stateQuery = useQuery({
    queryKey: ["onboarding-state", null],
    queryFn: () => fetchState({ data: {} }),
    staleTime: 10_000,
  });
  return (
    <p className="max-w-2xl text-muted-foreground" data-testid="setup-intro">
      {setupIntroText(stateQuery.data?.complete)}
    </p>
  );
}
