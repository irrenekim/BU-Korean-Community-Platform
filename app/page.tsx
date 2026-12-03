"use client";

import { useLanguage } from "@/components/LanguageProvider";

import { useSession } from "@clerk/nextjs";
import TodayDashboard from "@/components/TodayDashboard";
import Landing from "@/components/Landing";

export default function HomePage() {
  const { t: ui } = useLanguage();
  const { isLoaded, session } = useSession();
  const configured = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (isLoaded && session && configured) {
    const firstName = session.user.firstName || session.user.fullName?.split(" ")[0] || ui("BU student");
    return (
      <main className="px-4 py-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-[960px]">
          <TodayDashboard firstName={firstName} userId={session.user.id} />
        </div>
      </main>
    );
  }

  return <Landing />;
}
