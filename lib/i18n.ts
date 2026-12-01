import { ko } from "./i18n/ko";

export type Language = "en" | "ko";
export type TranslationValues = Record<string | number, string | number | null | undefined>;

// Explicit lookups only. Values are interpolated verbatim, without recursively
// translating them. Never call this function on user-authored text or names.
export function translate(language: Language, text: string | null | undefined, values: TranslationValues = {}): string {
  if (!text) return "";
  const canonical = text.replaceAll("&rsquo;", "’");
  const translated = language === "ko" ? (ko[text] ?? ko[canonical] ?? canonical) : canonical;
  return translated.replace(/\{(\w+)\}/g, (token, key: string) => String(values[key] ?? token));
}
