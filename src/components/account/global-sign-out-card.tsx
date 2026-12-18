import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useConfirmAction } from "@/components/ds";
import { toast } from "sonner";

/**
 * Sign out of every device. Review 18 Dec (round 3): this was a red "Danger
 * zone" with a loud red button and the browser's own confirm box. Signing out
 * is not destructive, so it is a quiet secondary button now, and it asks
 * first in the app's own dialog.
 */
export function GlobalSignOutCard() {
  const [loading, setLoading] = useState(false);
  const { confirm, confirmDialog } = useConfirmAction();

  const handleSignOut = async () => {
    const r = await confirm({
      title: "Sign out everywhere?",
      description: "You'll be signed out on every browser and app, including this one.",
      impact: ["You can sign back in straight away with your email and password"],
      confirmLabel: "Sign out everywhere",
      tone: "default",
    });
    if (!r.confirmed) return;

    setLoading(true);
    const { error } = await supabase.auth.signOut({ scope: "global" });

    if (error) {
      toast.error(error.message);
      setLoading(false);
    } else {
      toast.success("Signed out everywhere.");
      // The auth listener will handle redirection to /login
    }
  };

  return (
    <section className="rounded-xl border bg-card p-5">
      <h2 className="font-semibold">Other devices</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Signed in somewhere you no longer use? Sign out of every browser and app at once.
      </p>
      <div className="mt-4">
        <Button variant="outline" onClick={handleSignOut} disabled={loading} aria-busy={loading || undefined}>
          {/* Same label while it works, so the button never changes size. */}
          Sign out everywhere
        </Button>
      </div>
      {confirmDialog}
    </section>
  );
}
