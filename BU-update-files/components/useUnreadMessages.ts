"use client";

import { useEffect, useState } from "react";
import { useSession } from "@clerk/nextjs";
import { useSupabase } from "@/lib/supabase/client";

// How many direct messages are waiting for you. Checks every 30 seconds while
// the tab is open, and right away when a conversation is read (Messages.tsx).
export function useUnreadMessages() {
  const supabase = useSupabase();
  const { session } = useSession();
  const userId = session?.user.id;
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    async function load() {
      if (document.visibilityState !== "visible") return;
      const { count: unread, error } = await supabase.from("direct_messages")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", userId).is("read_at", null);
      // Before the database update there's no table yet: just show nothing.
      if (alive) setCount(error ? 0 : unread ?? 0);
    }
    const refresh = () => void load();
    refresh();
    const timer = setInterval(refresh, 30_000);
    window.addEventListener("dm:changed", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("dm:changed", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [supabase, userId]);

  return count;
}
