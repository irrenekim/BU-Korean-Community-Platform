// Housing extras: monthly rent and distance from campus.
// Plain data and math, so the post form, the filters and the server can all use it.

// The rent slider runs from $0 to $5,000 in $100 steps. The top end means "$5,000 and up".
export const RENT_MIN = 0;
export const RENT_MAX = 5000;
export const RENT_STEP = 100;
// The most a post can ask for (the database checks this too).
export const RENT_LIMIT = 20000;

// "Within … of campus" choices, in miles.
export const RADIUS_CHOICES = [0.5, 1, 2, 3] as const;

type Point = readonly [lat: number, lng: number];

// BU's Charles River Campus along Commonwealth Avenue, east to west:
// Kenmore Square, Marsh Plaza, Agganis Arena, West Campus.
const CAMPUS: readonly Point[] = [
  [42.3489, -71.0955],
  [42.3504, -71.105],
  [42.3523, -71.1172],
  [42.353, -71.1215],
];

// Around Boston a degree of latitude is about 69 miles and a degree of
// longitude about 51, which is accurate enough for "0.6 mi from campus".
const MILES_PER_LAT = 69.0;
const MILES_PER_LNG = 69.17 * Math.cos((42.35 * Math.PI) / 180);

// Straight-line miles from a point to the nearest part of campus, rounded to 0.1.
export function milesFromCampus(lat: number, lng: number): number {
  const px = lng * MILES_PER_LNG;
  const py = lat * MILES_PER_LAT;
  let best = Infinity;
  for (let i = 0; i < CAMPUS.length - 1; i++) {
    const ax = CAMPUS[i][1] * MILES_PER_LNG, ay = CAMPUS[i][0] * MILES_PER_LAT;
    const bx = CAMPUS[i + 1][1] * MILES_PER_LNG, by = CAMPUS[i + 1][0] * MILES_PER_LAT;
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return Math.round(best * 10) / 10;
}

// The middle of each neighborhood people can pick (lib/tagOptions.ts), roughly.
// Used when a post has no address: "Brighton" ≈ 1.6 mi from campus.
const NEIGHBORHOOD_CENTERS: Record<string, Point> = {
  "Allston": [42.3536, -71.132],
  "Back Bay": [42.3503, -71.081],
  "Beacon Hill": [42.3588, -71.0707],
  "Brighton": [42.348, -71.153],
  "Brookline": [42.3385, -71.121],
  "Brookline: Coolidge Corner": [42.342, -71.1214],
  "Brookline: Brookline Village": [42.3326, -71.1166],
  "BU Central Campus": [42.3504, -71.105],
  "BU East Campus": [42.3495, -71.099],
  "BU Fenway Campus": [42.3412, -71.1048],
  "BU South Campus": [42.3475, -71.1035],
  "BU West Campus": [42.3527, -71.1196],
  "Cambridge": [42.3654, -71.1037],
  "Charlestown": [42.3782, -71.0602],
  "Chinatown": [42.3501, -71.0624],
  "Dorchester": [42.3016, -71.0676],
  "Downtown": [42.3555, -71.0605],
  "East Boston": [42.3702, -71.0389],
  "Fenway": [42.344, -71.099],
  "Jamaica Plain": [42.3097, -71.1151],
  "Kenmore": [42.3489, -71.0955],
  "Malden": [42.4251, -71.0662],
  "Medford": [42.4184, -71.1062],
  "Mission Hill": [42.3328, -71.1033],
  "Newton": [42.337, -71.2092],
  "North End": [42.3647, -71.0542],
  "Quincy": [42.2529, -71.0023],
  "Roxbury": [42.3152, -71.0914],
  "Seaport": [42.3486, -71.0422],
  "Somerville": [42.3876, -71.0995],
  "South Boston": [42.3381, -71.0476],
  "South End": [42.3388, -71.0765],
  "Watertown": [42.3709, -71.1828],
  "West End": [42.3639, -71.066],
};

export const NEIGHBORHOOD_NAMES = Object.keys(NEIGHBORHOOD_CENTERS);

// Estimated miles from campus for a neighborhood tag, or null for "Other" / unknown.
export function neighborhoodMiles(tag: string | null | undefined): number | null {
  const center = tag ? NEIGHBORHOOD_CENTERS[tag] : undefined;
  return center ? milesFromCampus(center[0], center[1]) : null;
}

// The box the address search looks in: Greater Boston (west, north, east, south).
export const SEARCH_BOX = [-71.3, 42.45, -70.95, 42.22] as const;

// Is this point inside SEARCH_BOX?
export function inSearchBox(lat: number, lng: number): boolean {
  const [west, north, east, south] = SEARCH_BOX;
  return lng >= west && lng <= east && lat >= south && lat <= north;
}

// Typed rent → whole dollars, or null when empty. Throws on nonsense.
export function parseRent(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, "");
  if (!cleaned) return null;
  if (!/^\d+(\.\d+)?$/.test(cleaned)) throw new Error("Enter the rent as a number, like 1200.");
  const value = Math.round(Number(cleaned));
  if (value > RENT_LIMIT) throw new Error("Rent can be at most $20,000 a month.");
  return value;
}

export function isRentFiltered(range: readonly [number, number]) {
  return range[0] > RENT_MIN || range[1] < RENT_MAX;
}
