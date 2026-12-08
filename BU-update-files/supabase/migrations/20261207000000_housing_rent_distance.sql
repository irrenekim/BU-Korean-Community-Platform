-- Housing: rent per month and distance from campus, so people can filter
-- Housing posts by a price range and by "within 1 mile of campus".
-- Only ADDS two columns to posts. Existing housing posts get a distance
-- estimated from their neighborhood; their rent stays empty.
-- Run this BEFORE merging the code that uses it.

begin;

alter table public.posts
  add column if not exists rent_usd integer,        -- dollars per month (your share, if splitting)
  add column if not exists distance_mi numeric(4,1); -- straight-line miles to the nearest part of campus

alter table public.posts
  add constraint posts_rent_usd_range check (rent_usd is null or rent_usd between 0 and 20000),
  add constraint posts_distance_mi_range check (distance_mi is null or distance_mi between 0 and 99.9),
  -- Rent and distance only make sense on Housing posts.
  add constraint posts_housing_details_only check (category = 'housing' or (rent_usd is null and distance_mi is null));

create index if not exists posts_housing_rent_idx on public.posts (rent_usd) where category = 'housing';
create index if not exists posts_housing_distance_idx on public.posts (distance_mi) where category = 'housing';

-- Existing Housing posts: use the neighborhood's distance (same numbers as lib/housing.ts).
update public.posts p
set distance_mi = n.miles
from (values
  ('Allston', 0.5),
  ('Back Bay', 0.7),
  ('Beacon Hill', 1.4),
  ('Brighton', 1.6),
  ('Brookline', 1.0),
  ('Brookline: Coolidge Corner', 0.7),
  ('Brookline: Brookline Village', 1.3),
  ('BU Central Campus', 0.0),
  ('BU East Campus', 0.0),
  ('BU Fenway Campus', 0.6),
  ('BU South Campus', 0.2),
  ('BU West Campus', 0.0),
  ('Cambridge', 1.0),
  ('Charlestown', 2.7),
  ('Chinatown', 1.7),
  ('Dorchester', 3.6),
  ('Downtown', 1.8),
  ('East Boston', 3.2),
  ('Fenway', 0.4),
  ('Jamaica Plain', 2.9),
  ('Kenmore', 0.0),
  ('Malden', 5.5),
  ('Medford', 4.6),
  ('Mission Hill', 1.2),
  ('Newton', 4.6),
  ('North End', 2.4),
  ('Quincy', 8.2),
  ('Roxbury', 2.3),
  ('Seaport', 2.7),
  ('Somerville', 2.6),
  ('South Boston', 2.6),
  ('South End', 1.2),
  ('Watertown', 3.4),
  ('West End', 1.8)
) as n(tag, miles)
where p.category = 'housing' and p.distance_mi is null and p.tag = n.tag;

commit;
