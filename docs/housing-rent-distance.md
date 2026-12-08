# Housing: rent slider and distance from campus

Housing posts can say how much the rent is and how far the place is from campus,
and the Housing page can filter by both.

## What people see

- **Writing a post**: "Rent per month" (optional, whole dollars, your share if
  splitting) and "Address or nearby landmark" (optional). Press **Check distance**
  to see the match, or just publish and it's checked then.
- **Post cards**: `$1,100/mo` and `0.3 mi from campus` next to the neighborhood.
- **Filters** (right column on big screens, "More filters" on phones):
  - a two-handle rent slider from $0 to $5,000+ in $100 steps
  - "Within 0.5 / 1 / 2 / 3 mi" of campus
  - posts without a rent (or without a distance) drop out while that filter is on

## How the distance works

- "Campus" is BU's Charles River Campus along Commonwealth Ave, from Kenmore
  Square to West Campus. The distance is the straight line to the closest point
  of it, rounded to 0.1 mi (`lib/housing.ts`).
- With an address: `app/api/housing/distance` looks it up on OpenStreetMap's
  Nominatim service and returns only the miles. **The address is never saved**,
  only the distance.
- Without an address: the neighborhood's distance is used (a rough center for
  each neighborhood in `lib/housing.ts`). "Other" neighborhoods get no distance
  unless the poster adds an address.
- The migration fills in the neighborhood distance for existing Housing posts.

## Nominatim (address search) rules

The public Nominatim server is free but has a usage policy:
https://operations.osmfoundation.org/policies/nominatim/

- At most 1 request a second for the whole site, an identifying User-Agent,
  OpenStreetMap attribution next to the field, no search-as-you-type.
- The route follows these: it only searches when someone presses Check distance
  or publishes, queues requests one second apart, caches answers, and limits each
  person to 10 new searches per 10 minutes.
- To switch address search off (posts then use the neighborhood), set
  `GEOCODER_DISABLED=1` in Vercel and redeploy. `GEOCODER_URL` can point to another
  Nominatim-compatible server if the site ever outgrows the free one.

## Database

`supabase/migrations/20261207000000_housing_rent_distance.sql` adds `rent_usd`
and `distance_mi` to `posts` (Housing only, checked by constraints) and backfills
distances for existing Housing posts. It only adds things.
