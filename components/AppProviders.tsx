"use client";

import { ClerkProvider } from "@clerk/nextjs";
import { enUS, koKR } from "@clerk/localizations";
import type { ReactNode } from "react";
import { LanguageProvider, useLanguage } from "./LanguageProvider";

function LocalizedClerk({ children }: { children: ReactNode }) {
  const { language } = useLanguage();
  return <ClerkProvider localization={language === "ko" ? koKR : enUS}>{children}</ClerkProvider>;
}

export default function AppProviders({ children }: { children: ReactNode }) {
  return <LanguageProvider><LocalizedClerk>{children}</LocalizedClerk></LanguageProvider>;
}
