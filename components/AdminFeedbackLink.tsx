"use client";

import { useSession } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLanguage } from "./LanguageProvider";
import Icon from "./icons";

export default function AdminFeedbackLink({ compact = false }: { compact?: boolean }) {
  const { session } = useSession();
  const { t: ui } = useLanguage();
  const pathname = usePathname();
  const sessionId = session?.id;
  const [access, setAccess] = useState<{ sessionId: string; allowed: boolean } | null>(null);
  useEffect(() => {
    if (!sessionId) return;
    const controller = new AbortController();
    fetch("/api/admin/access", { cache: "no-store", signal: controller.signal })
      .then(async (response) => response.ok ? response.json() : { isAdmin: false })
      .then((result) => {
        if (!controller.signal.aborted) setAccess({ sessionId, allowed: result.isAdmin === true });
      }).catch(() => { /* Unavailable checks never reveal the admin link. */ });
    return () => controller.abort();
  }, [sessionId, pathname]);
  if (!sessionId || access?.sessionId !== sessionId || !access.allowed) return null;
  const active = pathname.startsWith("/admin/feedback");
  return (
    <Link href="/admin/feedback" prefetch={false} aria-current={active ? "page" : undefined}
      className={compact ? "rounded-lg px-2 py-1 text-sm font-semibold text-brand" :
        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition ${active ? "nav-active font-bold text-ink" : "font-medium text-gray-600 hover:bg-white/70 hover:text-ink"}`}>
      {!compact && <Icon name="feedback" className="h-[22px] w-[22px]" />}{ui("Feedback")}
    </Link>
  );
}
