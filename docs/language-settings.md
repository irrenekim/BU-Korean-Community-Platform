# English and Korean interface

The default language is English. In **My settings → Language**, choose English or
한국어. Changes apply immediately, including the Clerk sign-in/account UI and
FullCalendar. The choice is saved in this browser under `kc-language`, survives
refresh/navigation, and synchronizes between tabs. No database migration, external
translation API, service key or machine translation is involved.

The preference is device/browser-specific (like the existing theme preference),
not account-wide. A new browser starts in English. If browser storage is blocked,
the selection works for the current page session. Server HTML renders English;
the saved choice is applied after hydration. Browser-native date/input validation
and external calendar applications follow their own language settings.

## Content boundary

Only application-owned interface strings use the `useLanguage().t` dictionary.
Post/comment/feedback bodies, titles, author names, custom tags, locations, class
names, usernames, searches, and existing entered values remain verbatim. Example
post titles are also preserved. Preset filter/major/sport option labels can be
translated, but option `value`, slugs, routes, IDs, statuses and stored values
remain canonical English so existing queries and RLS keep working.

Emails sent by the existing server notification endpoint keep their current
English language; this change controls the website interface, not delivered mail.

## Implementation

- `components/LanguageProvider.tsx`: shared React context and storage subscription.
- `components/LanguagePicker.tsx`: settings control, available before login too.
- `components/AppProviders.tsx`: official Clerk English/Korean localization.
- `lib/i18n.ts`, `lib/i18n/ko.ts`: explicit dictionary and safe interpolation.
- `lib/format.ts`, `lib/schedule.ts`: explicit locale for displayed dates/times.

Pass user values as interpolation parameters rather than translating them. Add a
Korean entry whenever adding an application-owned English message. Avoid global
DOM text replacement: it would alter users' content and input values.

## Apply

1. Create `feature/language-settings` from the latest main and open Codespaces.
2. Upload `language-settings.patch` next to `package.json`.
3. Run `git apply --check language-settings.patch`, then `git apply language-settings.patch`.
4. Run `npm ci` (adds the official `@clerk/localizations` dependency).
5. Run `node --test tests/i18n.test.mjs`, `npm run lint` and `npm run build`
   with your usual environment variables.
6. Commit the changed `app`, `components`, `lib`, `package.json`, `package-lock.json`,
   this document and tests. Push the branch and open a PR into main.

## Preview checklist

- Fresh browser starts in English regardless of browser/OS language.
- Switch to 한국어 in Settings, navigate every tab, and reload.
- Switch back to English without losing typed post/comment/form input.
- Check Clerk modal and calendar language after each change.
- Verify users' literal titles such as "Save", names such as "Home", and comments
  such as "Open" are unchanged. Try English and Korean text and emoji.
- Select a Korean sport/major label; verify the submitted option value remains
  English and filters still find existing posts.
- Verify clear/invalid storage falls back to English and other tabs update.

No live Supabase data or deployment is changed by this patch.

## Verification performed

ESLint (no warnings), TypeScript and a webpack production build passed with
build-only placeholder credentials. Dictionary coverage, preset-label coverage,
interpolation, user-content boundaries and localized date helpers passed the
included Node tests. A separate mocked DOM integration check passed English/Korean
switching, refresh/remount persistence, cross-tab updates, Clerk locale selection,
canonical dropdown values and unchanged post/editor contents. Real account login,
live Supabase operations and visual layout still need a Vercel Preview check.

Patch baseline main: 1dddbd92aa87f7620c67f028303ae1b2e93b234f.
