"use client";

import dynamic from "next/dynamic";
import { useLanguage } from "@/components/LanguageProvider";

// Built only in the browser: it reads the address (?tab=…&with=…) and uses
// times relative to "now", which the server can't know.
const TryApp = dynamic(() => import("@/components/try/TryApp"), {
  ssr: false,
  loading: () => <Loading />,
});

function Loading() {
  const { t: ui } = useLanguage();
  return <p role="status" className="px-4 py-10 text-center text-gray-500">{ui("Loading…")}</p>;
}

export default function TryPage() {
  return <TryApp />;
}
