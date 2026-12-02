# Korean Community @ BU
 
Community site for Korean students at Boston University. Study groups, pickup games, sublets, and making plans with friends. Sign-up is limited to @bu.edu emails.
 
https://bukorean.vercel.app
 
## Features
 
- **Home** feed with recent posts from every board
- **Academics** posts tagged by college, major, and course (e.g. CAS · Economics · EC 101), with filters
- **Sports** posts and events with RSVPs, "Find a time" polls, and add-to-calendar (Google, Apple, Outlook)
- **Housing** roommates, sublets, and listings tagged and filtered by neighborhood
- **Plans** your weekly schedule ("My week"), finding a time that works for you and your friends, and adding friends by @username or invite link
- **My settings** phone number, email alerts on/off, and a list of what you follow
- **Follow** any filter (Soccer, Allston, CAS...) and get an email when a matching post goes up
- **Comments**, and a **Report** button on posts (reported posts get hidden for the person who reported them)
- **Feedback** page linked from every page
- Korean / English
Only signed-in BU students can read or write, and people can only edit their own posts.
 
## Stack
 
Next.js (App Router), TypeScript, Tailwind, Clerk for auth, Supabase for the database, Resend for emails, deployed on Vercel.
 
## Running it locally
 
Need Node 20+.
 
```bash
git clone https://github.com/irrenekim/BU-Korean-Community-Platform.git
cd BU-Korean-Community-Platform
npm install
cp .env.example .env.local
```
 
Fill in `.env.local`:
 
```
NEXT_PUBLIC_SUPABASE_URL=            # Supabase > Project Settings > API Keys
NEXT_PUBLIC_SUPABASE_ANON_KEY=       # the sb_publishable_... key
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=   # Clerk > API Keys (pk_test_...)
CLERK_SECRET_KEY=                    # Clerk > API Keys (sk_test_...)
RESEND_API_KEY=                      # Resend > API Keys (re_...), only needed for follow emails
```
 
Ask a teammate for the keys in a DM, not the group chat. Don't commit `.env.local`, and close it before taking screenshots.
 
```bash
npm run dev
```
 
Runs on http://localhost:3000.
 
## Accounts
 
Clerk and Supabase are owned by the shared team account, so anyone with access to it can manage them. Vercel is on the free Hobby plan, which only allows one person on the dashboard; the rest of the team doesn't need it since merges deploy automatically.
 
## Setting up from scratch
 
Only needed if you're rebuilding the whole thing.
 
### Clerk
 
- Create an application at clerk.com
- Turn on email sign-in (password optional)
- Restrictions > Allowlist: turn it on and add `bu.edu`
- Sessions > Customize session token:
```json
{ "email": "{{user.primary_email_address}}" }
```
- Integrations > Supabase: turn it on and copy the Clerk domain
- API Keys: copy the publishable and secret keys
Clerk development mode works on any URL, so there are no redirect URLs to set up.
 
### Supabase
 
- Authentication > Sign In / Providers > Third-Party Auth > Add provider > Clerk: paste the Clerk domain
- SQL Editor > New query: paste `supabase/schema.sql` and run it once (it stops if the tables already exist)
- Run every file in `supabase/migrations/` in filename order. These add follows, polls, friends and schedules, reports, and feedback
- Project Settings > API Keys: copy the project URL and publishable key
### Resend
 
- Make an account at resend.com and create an API key
- Until a domain is verified in Resend, follow emails only go to the account owner's own email
### Vercel
 
- Add New > Project, import the repo (leave the Next.js preset and root directory as they are)
- Add all 5 env vars. Tick Production and Preview so preview links can log in too
- Don't click Vercel's Supabase "Add" integration. It can create a second Supabase project
- Deploy
- Settings > Domains > Edit to change the URL (ours is `bukorean.vercel.app`)
If you change an env var later, go to Deployments > ⋯ on the newest one > Redeploy, or the site keeps using the old value.
 
## Changing the database
 
Don't edit `schema.sql` once the real database has data. Instead:
 
1. Add a new file to `supabase/migrations/` named `YYYYMMDDHHMMSS_name.sql` with just the change (`ALTER TABLE`, `CREATE TABLE`, `ALTER POLICY`, etc.)
2. Try it on a test Supabase project with the current schema and make sure existing data is fine
3. After the PR is merged, run only that new file in the team's Supabase SQL editor
4. Note in the PR that it's been applied so nobody runs it twice
When reviewing a PR, check Files changed for a `.sql` file. If there is one, it has to be run in Supabase or the feature won't save anything.
 
## Reading reports and feedback
 
In Supabase > Table Editor:
- `reports` has reported posts
- `feedback` has bug reports and ideas. Change `status` to `seen` or `fixed` and the person sees it on their Feedback page
## Structure
 
```
app/            pages (one folder per route), plus app/api/notify-followers for emails
components/     Navbar, CategoryPosts, CategoryFilters, PostComments, ReportButton, etc.
lib/            categories, academics, i18n, supabase client
supabase/       schema.sql and migrations
proxy.ts        Clerk auth
```
 
To add or rename a board, edit `lib/categories.ts` and add a folder in `app/`.
 
## Contributing
 
1. `git pull` on `main` before you start
2. Make a branch: `git checkout -b feature/whatever`
3. Commit, push, and open a PR to `main`
4. Wait for the Vercel check and open the Preview link to make sure it looks right
5. Someone else reviews and merges. If there are several PRs, merge them one at a time, since a later one might end up with conflicts
Merges to `main` deploy to bukorean.vercel.app in about 2 minutes. Use that link, not the long `...-irrenekim.vercel.app` ones, which are stuck on old versions.
 
## Team
 
BU LIKELION: 소영, 희서, 우주, 원우
 
