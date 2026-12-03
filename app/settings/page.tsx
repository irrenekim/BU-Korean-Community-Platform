"use client";

import { useLanguage } from "@/components/LanguageProvider";

import { SignInButton, useSession } from "@clerk/nextjs";
import { useEffect, useState, type FormEvent } from "react";
import { useSupabase } from "@/lib/supabase/client";
import { describeFollow } from "@/lib/tagMatch";
import type { CategorySlug } from "@/lib/categories";
import { normalizePhone } from "@/lib/phone";
import LanguagePicker from "@/components/LanguagePicker";
import ThemePicker from "@/components/ThemePicker";
import MyReportsFeedback from "@/components/MyReportsFeedback";
import Icon from "@/components/icons";
import Link from "next/link";

type Follow = { id: number; category: CategorySlug; filter_value: string };

export default function SettingsPage() {
  const { t: ui } = useLanguage();
  const { isLoaded, session } = useSession();
  const signedIn = isLoaded && Boolean(session);
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-6 lg:py-8">
      <div>
        <h1 className="text-[28px] font-extrabold tracking-tight">{ui("My settings")}</h1>
      </div>
      <LanguagePicker />
      {!isLoaded ? <p role="status">{ui("Loading…")}</p> : !session ? (
        <SignInButton mode="modal">
          <button className="btn-primary">{ui("Log in to see your settings")}</button>
        </SignInButton>
      ) : (
        <>
          <FollowList />
          <MyReportsFeedback />
        </>
      )}
      <ThemePicker />
      {signedIn && <ContactSettings userEmail={session?.user.primaryEmailAddress?.emailAddress ?? ""} />}
      <Link href="/feedback?from=/settings" className="card flex items-center gap-3 p-5 transition hover:ring-gray-300">
        <Icon name="feedback" className="h-6 w-6 text-brand" />
        <span className="flex-1">
          <span className="section-title block">{ui("Send feedback")}</span>
          <span className="muted">{ui("Report something broken or suggest an idea.")}</span>
        </span>
        <span aria-hidden className="text-gray-400">›</span>
      </Link>
    </main>
  );
}

// "What I follow": filters you get emails about.
function FollowList() {
  const { t: ui, language } = useLanguage();
  const supabase = useSupabase();
  const [follows, setFollows] = useState<Follow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    supabase.from("follows").select("id,category,filter_value").order("created_at").then(({ data, error: loadError }) => {
      if (ignore) return;
      if (loadError) setError("Could not load your settings. Has the new database file been run in Supabase?");
      setFollows((data ?? []) as Follow[]);
    });
    return () => { ignore = true; };
  }, [supabase]);

  async function unfollow(id: number) {
    const { error: deleteError } = await supabase.from("follows").delete().eq("id", id);
    if (deleteError) setError("Could not unfollow. Try again.");
    else setFollows((list) => list?.filter((follow) => follow.id !== id) ?? null);
  }

  return (
    <section className="card space-y-3 p-5">
      <h2 className="section-title">{ui("What I follow")}</h2>
      {!follows ? <p role="status" className="muted">{ui("Loading…")}</p> : follows.length === 0 ? (
        <p className="text-gray-600">{ui("Nothing yet. Pick a filter on Academics, Sports or Housing and click Follow.")}</p>
      ) : (
        <ul className="space-y-2">
          {follows.map((follow) => (
            <li key={follow.id} className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 px-3 py-2">
              <span className="text-sm font-medium">{describeFollow(follow.category, follow.filter_value, language)}</span>
              <button type="button" onClick={() => void unfollow(follow.id)}
                className="btn-secondary px-3 py-1">{ui("Unfollow")}</button>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert" className="text-sm text-danger">{ui(error)}</p>}
    </section>
  );
}

// "Contact & notifications": phone number and email/text alerts.
function ContactSettings({ userEmail }: { userEmail: string }) {
  const { t: ui } = useLanguage();
  const supabase = useSupabase();
  const [phone, setPhone] = useState("");
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    supabase.from("profiles").select("phone,email_alerts,sms_alerts").maybeSingle().then(({ data, error: loadError }) => {
      if (ignore) return;
      if (loadError) {
        setError("Could not load your settings. Has the new database file been run in Supabase?");
      } else {
        setPhone(data?.phone ?? "");
        setEmailAlerts(data?.email_alerts ?? true);
        setSmsAlerts(data?.sms_alerts ?? false);
      }
      setLoading(false);
    });
    return () => { ignore = true; };
  }, [supabase]);

  async function save(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    setError("");
    const normalized = phone.trim() ? normalizePhone(phone) : null;
    if (phone.trim() && !normalized) {
      setError("Enter a US number like 617-555-1234, or start with + and the country code (e.g. +82 10 1234 5678).");
      return;
    }
    setSaving(true);
    const { error: saveError } = await supabase.from("profiles").upsert({
      phone: normalized,
      email_alerts: emailAlerts,
      sms_alerts: Boolean(normalized) && smsAlerts,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    setSaving(false);
    if (saveError) setError("Could not save. Try again.");
    else {
      if (normalized) setPhone(normalized);
      setMessage("Saved.");
    }
  }

  if (loading) return <p role="status">{ui("Loading your settings…")}</p>;

  return (
    <form onSubmit={save} className="card space-y-4 p-5">
      <h2 className="section-title">{ui("Contact & notifications")}</h2>
      <label className="block text-sm font-medium">{ui("Phone number (optional)")}<input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)}
          placeholder="617-555-1234" autoComplete="tel" maxLength={20}
          className="input" />
        <span className="mt-1 block text-sm text-gray-500">{ui("Only you can see this. Use +country code for international numbers.")}</span>
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={emailAlerts} onChange={(event) => setEmailAlerts(event.target.checked)} />{ui("Email me about new posts I follow")}{userEmail && <span className="text-gray-500">({userEmail})</span>}
      </label>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={smsAlerts} disabled={!phone.trim()}
          onChange={(event) => setSmsAlerts(event.target.checked)} />{ui("Text me too ")}<span className="text-sm text-gray-500">{ui("(coming soon)")}</span>
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? ui("Saving…") : ui("Save")}
        </button>
        {message && <p role="status" className="text-green-700">{ui(message)}</p>}
      </div>
      {error && <p role="alert" className="text-danger">{ui(error)}</p>}
    </form>
  );
}
