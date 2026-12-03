"use client";

import { useLanguage } from "./LanguageProvider";

// Small EN / 한국어 switch for the top of a page.
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { language, setLanguage, t } = useLanguage();
  const options = [["en", "EN", "English"], ["ko", "한국어", "한국어"]] as const;
  return (
    <div role="group" aria-label={t("Language")} className={`inline-flex shrink-0 rounded-full bg-gray-100 p-1 ring-1 ring-gray-200 ${className}`}>
      {options.map(([id, label, full]) => (
        <button key={id} type="button" lang={id} aria-pressed={language === id} title={full} onClick={() => setLanguage(id)}
          className={`rounded-full px-3 py-1 text-sm font-semibold transition ${
            language === id ? "bg-white text-ink shadow-sm" : "text-gray-500 hover:text-ink"}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export default function LanguagePicker() {
  const { language, setLanguage, t } = useLanguage();
  return (
    <section className="card space-y-3 p-5" aria-labelledby="language-heading">
      <h2 id="language-heading" className="section-title">{t("Language")}</h2>
      <label className="block text-sm font-medium">
        {t("Display language")}
        <select value={language} onChange={(event) => setLanguage(event.target.value === "ko" ? "ko" : "en")} className="input">
          <option value="en" lang="en">English</option>
          <option value="ko" lang="ko">한국어</option>
        </select>
      </label>
    </section>
  );
}
