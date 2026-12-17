import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** The signed-in user's id, read once from the auth client (null until known). */
export function useAuthUserId(): string | null {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (live) setId(data.user?.id ?? null);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return id;
}
