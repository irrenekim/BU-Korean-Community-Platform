"use client";

import { useLanguage } from "./LanguageProvider";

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
      <p className="muted" role="status">{t("Saved on this device. Posts, comments and anything you type stay in their original language.")}</p>
    </section>
  );
}
