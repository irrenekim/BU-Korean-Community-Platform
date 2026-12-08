"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import Icon from "./icons";
import { RADIUS_CHOICES, RENT_MAX, RENT_MIN, RENT_STEP, isRentFiltered } from "@/lib/housing";

export type RentRange = [number, number];

// "$1,200"
export function dollars(value: number, locale: string) {
  return `$${value.toLocaleString(locale)}`;
}

// "Any price", "$800 – $2,000", "$800 and up", "Up to $2,000"
export function useRentLabel() {
  const { t: ui, locale } = useLanguage();
  return (range: RentRange) => {
    if (!isRentFiltered(range)) return ui("Any price");
    if (range[1] >= RENT_MAX) return ui("{0} and up", { 0: dollars(range[0], locale) });
    if (range[0] <= RENT_MIN) return ui("Up to {0}", { 0: dollars(range[1], locale) });
    return `${dollars(range[0], locale)} – ${dollars(range[1], locale)}`;
  };
}

// Housing only: a two-handle rent slider and "within … of campus" chips.
// The slider shows the new range right away and searches once you stop moving it.
export default function HousingFilters({ rent, radius, onRent, onRadius }: {
  rent: RentRange;
  radius: number | null;
  onRent: (range: RentRange) => void;
  onRadius: (miles: number | null) => void;
}) {
  const { t: ui, locale } = useLanguage();
  const rentLabel = useRentLabel();
  const rentId = useId();
  const radiusId = useId();
  // While a handle is moving, show the draft; otherwise show what's applied.
  const [draft, setDraft] = useState<RentRange | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const shown = draft ?? rent;

  function move(next: RentRange) {
    setDraft(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setDraft(null);
      onRent(next);
    }, 350);
  }

  const span = RENT_MAX - RENT_MIN;
  const from = (shown[0] - RENT_MIN) / span;
  const to = (shown[1] - RENT_MIN) / span;
  // When the handles meet near the top, the low handle must be the one you can grab.
  const lowOnTop = shown[0] >= shown[1] - RENT_STEP && shown[0] > (RENT_MIN + RENT_MAX) / 2;
  const valueText = (value: number) => value >= RENT_MAX ? `${dollars(RENT_MAX, locale)}+` : dollars(value, locale);
  const active = isRentFiltered(shown) || radius !== null;

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <p id={rentId} className="text-sm font-semibold">{ui("Rent per month")}</p>
          <p className="text-sm font-medium tabular-nums text-gray-600" aria-live="polite">{rentLabel(shown)}</p>
        </div>
        <div className="range-pair mt-2" role="group" aria-labelledby={rentId}>
          <span className="range-track" />
          <span className="range-fill" style={{ left: `calc(11px + ${from} * (100% - 22px))`, width: `calc(${to - from} * (100% - 22px))` }} />
          <input type="range" min={RENT_MIN} max={RENT_MAX} step={RENT_STEP} value={shown[0]}
            aria-label={ui("Lowest rent")} aria-valuetext={valueText(shown[0])} style={{ zIndex: lowOnTop ? 3 : 2 }}
            onChange={(event) => move([Math.min(Number(event.target.value), shown[1] - RENT_STEP), shown[1]])} />
          <input type="range" min={RENT_MIN} max={RENT_MAX} step={RENT_STEP} value={shown[1]}
            aria-label={ui("Highest rent")} aria-valuetext={valueText(shown[1])} style={{ zIndex: lowOnTop ? 2 : 3 }}
            onChange={(event) => move([shown[0], Math.max(Number(event.target.value), shown[0] + RENT_STEP)])} />
        </div>
        <div className="mt-1 flex justify-between text-xs text-gray-500" aria-hidden>
          <span>{dollars(RENT_MIN, locale)}</span><span>{dollars(RENT_MAX, locale)}+</span>
        </div>
        {isRentFiltered(shown) && <p className="mt-1.5 text-xs text-gray-500">{ui("Posts without a rent are hidden while a price range is set.")}</p>}
      </div>

      <div>
        <p id={radiusId} className="text-sm font-semibold">{ui("Distance from campus")}</p>
        <div role="group" aria-labelledby={radiusId} className="mt-2 flex flex-wrap gap-2">
          <button type="button" aria-pressed={radius === null} onClick={() => onRadius(null)}
            className={`chip ${radius === null ? "chip-on" : ""}`}>{ui("Any distance")}</button>
          {RADIUS_CHOICES.map((miles) => (
            <button key={miles} type="button" aria-pressed={radius === miles} onClick={() => onRadius(miles)}
              className={`chip ${radius === miles ? "chip-on" : ""}`}>
              {ui("Within {0} mi", { 0: miles })}
            </button>
          ))}
        </div>
        <p className="mt-1.5 flex items-start gap-1 text-xs text-gray-500">
          <Icon name="pin" className="mt-px h-3.5 w-3.5 shrink-0" />
          {ui("Straight-line distance to the closest part of campus, Kenmore to West Campus.")}
        </p>
      </div>

      {active && (
        <button type="button" className="text-sm link" onClick={() => {
          clearTimeout(timer.current);
          setDraft(null);
          onRent([RENT_MIN, RENT_MAX]);
          onRadius(null);
        }}>{ui("Reset price and distance")}</button>
      )}
    </div>
  );
}
