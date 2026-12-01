"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { translate, type Language, type TranslationValues } from "@/lib/i18n";

export const LANGUAGE_KEY = "kc-language";
const CHANGED = "kc-language-change";
let memoryLanguage: Language = "en";

export function readLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANGUAGE_KEY);
    return saved === "ko" ? "ko" : "en";
  } catch { /* Still allow switching when storage is blocked. */ }
  return memoryLanguage;
}

function subscribe(callback: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === LANGUAGE_KEY || event.key === null) callback(); };
  window.addEventListener(CHANGED, callback);
  window.addEventListener("storage", onStorage);
  return () => { window.removeEventListener(CHANGED, callback); window.removeEventListener("storage", onStorage); };
}

const LanguageContext = createContext<{
  language: Language;
  locale: "en-US" | "ko-KR";
  setLanguage: (language: Language) => void;
  t: (text: string | null | undefined, values?: TranslationValues) => string;
} | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  // English on first visit and server render; never infer from browser language.
  const language = useSyncExternalStore(subscribe, readLanguage, () => "en" as Language);
  const setLanguage = useCallback((next: Language) => {
    if (next !== "ko" && next !== "en") return;
    memoryLanguage = next;
    try { localStorage.setItem(LANGUAGE_KEY, next); } catch { /* Session-only fallback. */ }
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  useEffect(() => { document.documentElement.lang = language; document.title = translate(language, "Korean Community") + " @ BU"; }, [language]);
  const t = useCallback((text: string | null | undefined, values?: TranslationValues) => translate(language, text, values), [language]);
  const value = useMemo(() => ({ language, locale: language === "ko" ? "ko-KR" as const : "en-US" as const, setLanguage, t }), [language, setLanguage, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside LanguageProvider");
  return context;
}
