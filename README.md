# Korean Community @ BU
 
Community site for Korean students at Boston University. Study groups, pickup games, sublets, etc. Sign-up is limited to @bu.edu emails.
 
https://bukorean.vercel.app
 
## Pages
 
- `/` home feed with recent posts from every board
- `/academics` study partners, notes, course tips (filter by course or major)
- `/sports` pickup games and match viewings, with Events, Find a time, and Posts tabs
- `/housing` roommates, sublets, listings (search by neighborhood)
- `/plans` plans
- `/settings` profile and account settings
- `/feedback` feedback form, linked from every page
Users can only edit their own posts, and posts/comments can be reported.
 
## Stack
 
Next.js (App Router), TypeScript, Tailwind, Clerk for auth, Supabase for the database, deployed on Vercel.
 
## Setup
 
Need Node 20+.
 
```bash
git clone https://github.com/<team-account>/korean-community.git
cd korean-community
npm install
cp .env.example .env.local
```
 
Fill in `.env.local` with the Clerk publishable/secret keys (Clerk dashboard > API Keys) and the Supabase project URL and publishable key (Supabase > Project Settings > API Keys). Don't commit this file.
 
```bash
npm run dev
```
 
Runs on http://localhost:3000.
 
### Clerk
 
- Turn on email sign-in (password optional)
- Restrictions > Allowlist: add `bu.edu`
- Sessions > Customize session token:
```json
{ "email": "{{user.primary_email_address}}" }
```
- Integrations > Supabase: turn it on and copy the Clerk domain
### Supabase
 
- Authentication > Third-Party Auth: add Clerk with the domain from above
- Run `supabase/schema.sql` in the SQL editor
- Then run anything in `supabase/migrations/` in order
To change the schema later, add a new file to `supabase/migrations/` (`YYYYMMDDHHMMSS_name.sql`) instead of editing `schema.sql`.
 
## Structure
 
```
app/            pages (one folder per route)
components/     Navbar, CategoryPage, etc.
lib/            categories.ts, supabase client
supabase/       schema.sql and migrations
proxy.ts        Clerk auth
```
 
To add or rename a board, edit `lib/categories.ts` and add a folder in `app/`.
 
## Contributing
 
Make a branch off `main`, push it, and open a PR. Someone else reviews before merging. Merges to `main` deploy automatically on Vercel.
 
## Team
 
BU LIKELION: 소영, 희서, 우주, 원우
 
