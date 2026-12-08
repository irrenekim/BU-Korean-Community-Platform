"use client";

import { useId, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { neighborhoodMiles } from "@/lib/housing";
import { ALL_NEIGHBORHOODS } from "@/lib/tagOptions";

export type FoundAddress = { address: string; miles: number; label: string };
export type HousingDraft = { rent: string; address: string; found: FoundAddress | null };
type SavedHousing = { tag: string | null; distance_mi?: number | null } | null;

// Ask our server how far an address is from campus. It looks the address up on
// OpenStreetMap and sends back only the distance; the address is never saved.
export async function findAddress(address: string): Promise<FoundAddress> {
  const response = await fetch("/api/housing/distance", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address }),
  }).catch(() => null);
  const data = await response?.json().catch(() => null);
  if (!response?.ok) throw new Error(data?.error || "Address search isn't working right now. Leave it empty to use the neighborhood.");
  if (!data?.found) throw new Error("We couldn't find that address near Boston. Try the street number and name, or leave it empty to use the neighborhood.");
  return { address, miles: Number(data.miles), label: String(data.label ?? "") };
}

// What distance a save would store: from the address, the post's saved one, or the neighborhood.
export function plannedDistance(draft: HousingDraft, tag: string, saved: SavedHousing) {
  const address = draft.address.trim();
  if (address) {
    return draft.found?.address === address
      ? { source: "address" as const, miles: draft.found.miles }
      : { source: "unchecked" as const, miles: null };
  }
  if (saved && saved.distance_mi != null && saved.tag === tag) return { source: "saved" as const, miles: Number(saved.distance_mi) };
  const miles = neighborhoodMiles(tag);
  return miles === null ? { source: "none" as const, miles } : { source: "neighborhood" as const, miles };
}

// Housing post form: rent, and an optional address used only to work out the distance.
export default function HousingDetails({ draft, onChange, tag, saved, disabled }: {
  draft: HousingDraft;
  onChange: (next: HousingDraft) => void;
  tag: string;
  saved: SavedHousing;
  disabled: boolean;
}) {
  const { t: ui } = useLanguage();
  const addressId = useId();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const plan = plannedDistance(draft, tag, saved);
  const listed = (ALL_NEIGHBORHOODS as readonly string[]).includes(tag);

  async function check() {
    const address = draft.address.trim();
    if (!address) return;
    setChecking(true);
    setError("");
    try {
      onChange({ ...draft, found: await findAddress(address) });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Address search isn't working right now. Leave it empty to use the neighborhood.");
    } finally {
      setChecking(false);
    }
  }

  let status: string;
  if (checking) status = ui("Looking up the address…");
  else if (plan.source === "address") {
    const place = draft.found?.label || draft.address;
    status = plan.miles === 0 ? ui("On campus ({0})", { 0: place }) : ui("About {0} mi from campus ({1})", { 0: plan.miles, 1: place });
  }
  else if (plan.source === "unchecked") status = ui("Press Check distance, or publish and we'll check it then.");
  else if (plan.source === "saved") status = plan.miles === 0 ? ui("Saved: on campus.") : ui("Saved: about {0} mi from campus.", { 0: plan.miles });
  else if (plan.source === "neighborhood") {
    const area = listed ? ui(tag) : tag;
    status = plan.miles === 0 ? ui("No address? We'll use {0}: on campus.", { 0: area })
      : ui("No address? We'll use {0}: about {1} mi from campus.", { 0: area, 1: plan.miles });
  }
  else status = ui("Add an address so people filtering by distance can find this post.");

  return (
    <div className="grid gap-4 sm:grid-cols-[170px_minmax(0,1fr)]">
      <label className="block text-sm font-medium">{ui("Rent per month")}
        <span className="relative block">
          <span className="pointer-events-none absolute left-3 top-1/2 mt-[3px] -translate-y-1/2 text-gray-500">$</span>
          <input name="rent" inputMode="numeric" maxLength={9} placeholder="1200" value={draft.rent}
            onChange={(event) => onChange({ ...draft, rent: event.target.value })} className="input pl-7" />
        </span>
        <span className="mt-1 block text-xs font-normal text-gray-500">{ui("Optional. Splitting? Put your share.")}</span>
      </label>
      <div className="min-w-0 text-sm">
        <label htmlFor={addressId} className="block font-medium">{ui("Address or nearby landmark (optional)")}</label>
        <div className="flex items-start gap-2">
          <input id={addressId} value={draft.address} maxLength={150} autoComplete="off"
            placeholder={ui("e.g. 1000 Commonwealth Ave")}
            onChange={(event) => { setError(""); onChange({ ...draft, address: event.target.value }); }}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void check(); } }}
            className="input min-w-0" />
          <button type="button" onClick={() => void check()} disabled={disabled || checking || !draft.address.trim()}
            className="btn-secondary mt-1.5 shrink-0 py-2.5">{ui("Check distance")}</button>
        </div>
        {error
          ? <p role="alert" className="mt-1 text-xs text-danger">{ui(error)}</p>
          : <p aria-live="polite" className="mt-1 text-xs text-gray-600">{status}</p>}
        <p className="mt-1 text-xs text-gray-500">{ui("Only the distance is saved, never the address. Address search uses OpenStreetMap")}{" "}
          (<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">© OpenStreetMap contributors</a>).
        </p>
      </div>
    </div>
  );
}
