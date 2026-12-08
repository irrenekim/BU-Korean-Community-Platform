import { auth } from "@clerk/nextjs/server";
import { SEARCH_BOX, inSearchBox, milesFromCampus } from "@/lib/housing";

// Housing post form: address → miles from campus.
// The address is looked up on OpenStreetMap's Nominatim service. Only the miles
// (and a short label so the poster can confirm the match) go back to the
// browser, and only the miles are saved with the post. Nothing is logged.
//
// Nominatim usage policy: https://operations.osmfoundation.org/policies/nominatim/
// At most 1 request a second for the whole app, an identifying User-Agent,
// OpenStreetMap attribution next to the field, cached answers, no
// search-as-you-type. We only search when someone presses "Check distance"
// or publishes. Set GEOCODER_DISABLED=1 in Vercel to switch this off (posts
// then use the neighborhood's distance); GEOCODER_URL can point to another
// Nominatim-compatible server.

type Found = { miles: number; label: string } | null;

const cache = new Map<string, Found>();
const recentByUser = new Map<string, number[]>();
let nextSlot = 0;

function respond(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

// "1000, Commonwealth Avenue, Allston, Boston, …" → "1000 Commonwealth Avenue, Allston, Boston"
function shortLabel(name: string) {
  const parts = name.split(",").map((part) => part.trim()).filter(Boolean);
  if (parts.length > 1 && /^\d+[a-z]?(-\d+[a-z]?)?$/i.test(parts[0])) parts.splice(0, 2, `${parts[0]} ${parts[1]}`);
  return parts.slice(0, 3).join(", ").slice(0, 120);
}

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return respond({ error: "Sign in to continue." }, 401);
  if (process.env.GEOCODER_DISABLED === "1") {
    return respond({ error: "Address search is off right now. Leave it empty to use the neighborhood." }, 503);
  }

  const body = await request.json().catch(() => null);
  const address = typeof body?.address === "string" ? body.address.trim().replace(/\s+/g, " ") : "";
  if (address.length < 3 || address.length > 150) return respond({ error: "Enter a street address or a landmark." }, 400);

  const key = address.toLowerCase();
  if (cache.has(key)) {
    const hit = cache.get(key)!;
    return respond(hit ? { found: true, ...hit } : { found: false });
  }

  // Each person: up to 10 new searches every 10 minutes.
  const now = Date.now();
  const recent = (recentByUser.get(userId) ?? []).filter((time) => now - time < 10 * 60_000);
  if (recent.length >= 10) return respond({ error: "Too many address searches. Try again in a few minutes." }, 429);
  recentByUser.set(userId, [...recent, now]);

  // Whole app: one request a second at most, so queue briefly or say we're busy.
  const slot = Math.max(now, nextSlot);
  if (slot - now > 5000) return respond({ error: "Address search is busy. Try again in a moment." }, 503);
  nextSlot = slot + 1100;
  if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));

  const url = new URL(process.env.GEOCODER_URL || "https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({
    q: address,
    format: "jsonv2",
    limit: "1",
    countrycodes: "us",
    viewbox: SEARCH_BOX.join(","),
    bounded: "1",
  }).toString();

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "BU-Korean-Community/1.0 (+https://bukorean.vercel.app)",
        "Accept-Language": "en",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Geocoder answered ${response.status}`);
    const results: unknown = await response.json();
    const first = Array.isArray(results) ? (results[0] as { lat?: string; lon?: string; display_name?: string } | undefined) : undefined;
    const lat = Number(first?.lat);
    const lng = Number(first?.lon);
    const found: Found = first && Number.isFinite(lat) && Number.isFinite(lng) && inSearchBox(lat, lng)
      ? { miles: milesFromCampus(lat, lng), label: shortLabel(String(first.display_name ?? "")) }
      : null;
    if (cache.size >= 500) cache.delete(cache.keys().next().value!);
    cache.set(key, found);
    return respond(found ? { found: true, ...found } : { found: false });
  } catch {
    // Don't log the address itself.
    console.error("Address search failed");
    return respond({ error: "Address search isn't working right now. Leave it empty to use the neighborhood." }, 502);
  }
}
