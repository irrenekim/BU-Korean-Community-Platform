# PDF attachments

Posts in Academics, Sports and Housing can have up to 3 PDFs (class notes, a
lease, a flyer…), next to the photos. It works like post photos
(`docs/post-images.md`).

## Limits and behavior

- PDF only, 10 MB each, 3 per post. The browser checks the file really starts
  with `%PDF-`; the bucket only accepts `application/pdf`.
- The file's name is kept for display (Korean names work), e.g. `경제학 노트.pdf`.
  It's stored under a random name in the author's folder.
- Saving uploads the PDFs first, then saves the post. A failed save keeps the
  form and reuses finished uploads on retry.
- Opening a PDF uses a signed link valid for an hour, refreshed while the page
  stays open. Only signed-in BU students can open them.

## Database and Storage

`supabase/migrations/20261207010000_post_files.sql`:

- adds `posts.files`, a list of `{ "path", "name", "size" }` (max 3)
- creates a **private** `post-files` bucket (10 MB, `application/pdf`)
- Storage rules: upload only into your own folder; read a PDF if it's attached
  to a post, or if it's your own upload
- a trigger refuses PDFs that aren't the author's own uploads, duplicates, or
  more than 3, even from someone calling the database directly

Saved files can't be overwritten or deleted from the website. Removing a PDF from
a post removes the reference only; cleaning up unused files is an admin task in
the Supabase Storage dashboard (same as photos).
