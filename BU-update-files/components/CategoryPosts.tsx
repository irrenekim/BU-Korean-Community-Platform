"use client";

import { useLanguage } from "@/components/LanguageProvider";

import Link from "next/link";
import { SignInButton, useSession } from "@clerk/nextjs";
import { useEffect, useState, useRef, type FormEvent } from "react";
import { useSupabase } from "@/lib/supabase/client";
import type { CategorySlug } from "@/lib/categories";
import CategoryFilters, { FILTERS, QuickChips } from "./CategoryFilters";
import Icon from "./icons";
import { COLLEGES, SEP, majorsOf, parseAcademicTag } from "@/lib/academics";
import PostComments from "./PostComments";
import ReportButton from "./ReportButton";
import Avatar from "./Avatar";
import { PersonButton } from "./PersonCard";
import PostImages from "./PostImages";
import PostImagePicker, { type PendingImage } from "./PostImagePicker";
import PostFiles from "./PostFiles";
import PostFilePicker, { type PendingFile } from "./PostFilePicker";
import HousingFilters, { dollars, useRentLabel, type RentRange } from "./HousingFilters";
import HousingDetails, { findAddress, plannedDistance, type HousingDraft } from "./HousingDetails";
import { IMAGE_BUCKET, MAX_IMAGE_BYTES, IMAGE_SIZE_ERROR } from "@/lib/post-images";
import { FILE_BUCKET, FILE_SIZE_ERROR, MAX_FILE_BYTES, cleanFileName, type PostFile } from "@/lib/post-files";
import { RENT_MAX, RENT_MIN, isRentFiltered, parseRent } from "@/lib/housing";
import { timeAgo } from "@/lib/format";

type Post = {
  id: number;
  author_id: string;
  author_name: string | null;
  title: string;
  body: string;
  tag: string | null;
  created_at: string;
  image_paths: string[];
  // Added by later database updates; older databases simply don't send them.
  files?: PostFile[] | null;
  rent_usd?: number | null;
  distance_mi?: number | null;
};

// A save failed because the database hasn't had the latest update yet.
const NEEDS_DB_UPDATE = "This needs the latest database update. Please tell the site team.";
function saveErrorMessage(error: { code?: string; message?: string }) {
  return error.code === "PGRST204" || error.code === "42703" ? NEEDS_DB_UPDATE : null;
}

export default function CategoryPosts({ slug }: { slug: CategorySlug }) {
  const { t: ui } = useLanguage();
  const { isLoaded, session } = useSession();
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return <p role="status" className="muted">{ui("Posts are unavailable while the database is being configured.")}</p>;
  }
  if (!isLoaded) return <p role="status" className="muted">{ui("Loading…")}</p>;
  if (!session) {
    return (
      <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
        <p className="font-semibold">{ui("Posts are for BU students")}</p>
        <p className="muted">{ui("Log in with your @bu.edu email to read and write posts.")}</p>
        <SignInButton mode="modal">
          <button className="btn-primary">{ui("Log in")}</button>
        </SignInButton>
      </div>
    );
  }
  return <SignedInPosts key={session.id + slug} slug={slug} userId={session.user.id}
    authorName={session.user.fullName || session.user.username || "BU student"} />;
}

function SignedInPosts({ slug, userId, authorName }: {
  slug: CategorySlug;
  userId: string;
  authorName: string;
}) {
  const { t: ui, language, locale } = useLanguage();
  const supabase = useSupabase();
  const [posts, setPosts] = useState<Post[]>([]);
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState("");
  const [total, setTotal] = useState(0);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [editor, setEditor] = useState<Post | "new" | null>(null);
  // Housing only: rent range and "within … miles of campus".
  const [rent, setRent] = useState<RentRange>([RENT_MIN, RENT_MAX]);
  const [radius, setRadius] = useState<number | null>(null);
  const rentLabel = useRentLabel();
  const pageSize = 20;
  // Posts this person reported are hidden for them.
  const [reported, setReported] = useState<Set<number>>(new Set());

  useEffect(() => {
    let ignore = false;
    supabase.from("reports").select("post_id").then(({ data, error }) => {
      if (ignore || error || !data) return;
      setReported(new Set(data.map((row: { post_id: number }) => row.post_id)));
    });
    return () => { ignore = true; };
  }, [supabase]);

  // Opened from a link like /academics?post=123 (e.g. after withdrawing a report):
  // jump to the page the post is on, then scroll to it and highlight it.
  const [focusId, setFocusId] = useState<number | null>(null);
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("post"));
    if (!Number.isInteger(id) || id <= 0) return;
    let ignore = false;
    (async () => {
      const { data: target } = await supabase.from("posts").select("id,created_at").eq("id", id).eq("category", slug).maybeSingle();
      if (ignore || !target) return;
      const { count } = await supabase.from("posts").select("id", { count: "exact", head: true })
        .eq("category", slug).gt("created_at", target.created_at);
      if (ignore) return;
      setLoading(true);
      setPage(Math.floor((count ?? 0) / pageSize));
      setFocusId(id);
    })();
    return () => { ignore = true; };
  }, [supabase, slug]);

  useEffect(() => {
    if (!focusId || loading) return;
    const element = document.getElementById(`post-${focusId}`);
    if (!element) return;
    element.scrollIntoView({ behavior: "smooth", block: "center" });
    history.replaceState(null, "", window.location.pathname);
    const timer = setTimeout(() => setFocusId(null), 2500);
    return () => clearTimeout(timer);
  }, [focusId, loading, posts]);

  function hideReported(postId: number) {
    setReported((current) => new Set(current).add(postId));
    setNotice("Thanks for reporting. We've hidden that post for you, and the team will review it.");
  }

  useEffect(() => {
    const abort = new AbortController();
    async function load() {
      try {

// "*": newer columns (PDFs, rent, distance) come along once the database has them.
let query = supabase
  .from("posts")
  .select("*", { count: "exact" })
  .eq("category", slug);

const listed = FILTERS[slug].allOptions ?? FILTERS[slug].options;
const [college, major, extra] = filter.split(SEP);
const isCollege = slug === "academics" && COLLEGES.some((c) => c.code === college);
if (isCollege && !major && !extra) {
  // Whole college, e.g. "CAS" → every "CAS · …" post
  query = query.like("tag", `${college}${SEP}%`);
} else if (isCollege && major && !extra) {
  // One major, with or without a course: "CAS · Economics" or "CAS · Economics · EC 101"
  const exact = `${college}${SEP}${major}`;
  query = query.or(`tag.eq."${exact}",tag.like."${exact}${SEP}*"`);
} else if (filter === "Other" && slug !== "academics") {
  // "Other" = any tag that isn't one of the listed choices
  const known = listed.filter((option) => option !== "Other")
    .map((option) => `"${option}"`).join(",");
  query = query.not("tag", "is", null).not("tag", "in", `(${known})`);
} else if (filter && slug !== "academics" && listed.includes(filter)) {
  // A listed sport / neighborhood: exact match ("Tennis" ≠ "Table Tennis")
  query = query.eq("tag", filter);
} else if (filter) {
  const escaped = filter.replace(/[\\%_]/g, "\\$&");
  query = query.ilike("tag", `%${escaped}%`);
}
if (slug === "housing") {
  // Comparing with an empty rent or distance is never true, so posts without one drop out.
  if (rent[0] > RENT_MIN) query = query.gte("rent_usd", rent[0]);
  if (rent[1] < RENT_MAX) query = query.lte("rent_usd", rent[1]);
  if (radius !== null) query = query.lte("distance_mi", radius);
}

const { data, count, error } = await query
  .order("created_at", { ascending: false })
  .order("id", { ascending: false })
  .range(page * pageSize, (page + 1) * pageSize - 1)
  .abortSignal(abort.signal);

        if (error) throw error;
        if (abort.signal.aborted) return;
        setPosts(data);
        setTotal(count ?? 0);
        setLoadError("");
      } catch {
        if (!abort.signal.aborted) setLoadError("Could not load posts. Please try again.");
      } finally {
        if (!abort.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => abort.abort();
  }, [supabase, slug, page, revision, filter, rent, radius]);

  function refresh() {
    setLoading(true);
    setRevision((value) => value + 1);
  }

  function changePage(next: number) {
    setLoading(true);
    setPage(next);
  }

  function pickFilter(next: string) {
    if (next === filter) return;
    setLoading(true);
    setPage(0);
    setFilter(next);
  }

  function pickRent(next: RentRange) {
    if (next[0] === rent[0] && next[1] === rent[1]) return;
    setLoading(true);
    setPage(0);
    setRent(next);
  }

  function pickRadius(next: number | null) {
    if (next === radius) return;
    setLoading(true);
    setPage(0);
    setRadius(next);
  }

  function resetHousing() {
    pickRent([RENT_MIN, RENT_MAX]);
    pickRadius(null);
  }

  const housingActive = slug === "housing" && (isRentFiltered(rent) || radius !== null);
  const filterSummary = [
    filter,
    slug === "housing" && isRentFiltered(rent) ? rentLabel(rent) : "",
    slug === "housing" && radius !== null ? ui("Within {0} mi", { 0: radius }) : "",
  ].filter(Boolean).join(", ");
  const housingFilters = slug === "housing" ? (
    <div className="border-t border-gray-100 pt-4">
      <HousingFilters rent={rent} radius={radius} onRent={pickRent} onRadius={pickRadius} />
    </div>
  ) : null;
  const label = { academics: "Academics", sports: "Sports", housing: "Housing" }[slug];

  const filterPanel = (
    <section className="card space-y-4 p-5" aria-label={ui("More filters")}>
      <h2 className="section-title">{ui("Narrow it down")}</h2>
      <CategoryFilters slug={slug} value={filter} onChange={pickFilter} />
      {housingFilters}
    </section>
  );

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-4">
        <QuickChips slug={slug} value={filter} onChange={pickFilter} />

        {/* Phones/tablets: the detailed filters fold into a disclosure */}
        <details className="card p-0 xl:hidden [&[open]]:p-5">
          <summary className="cursor-pointer list-none px-5 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">{ui("More filters")}{filterSummary && <span className="font-normal text-gray-500">: {filterSummary}</span>}
          </summary>
          <div className="mt-2 space-y-4"><CategoryFilters slug={slug} value={filter} onChange={pickFilter} />{housingFilters}</div>
        </details>
        {filter && <div className="xl:hidden"><FollowButton category={slug} filter={filter} /></div>}

        {/* Composer */}
        {editor ? (
          <PostEditor key={editor === "new" ? "new" : editor.id} slug={slug} userId={userId}
            authorName={authorName} post={editor === "new" ? null : editor}
            onCancel={() => setEditor(null)} onSaved={() => {
              setNotice(editor === "new" ? "Post published." : "Changes saved.");
              setEditor(null);
              setPage(0);
              refresh();
            }} />
        ) : (
          <button type="button" onClick={() => { setEditor("new"); setNotice(""); }}
            className="card flex w-full items-center gap-3 p-3 pr-4 text-left transition hover:ring-gray-300">
            <Avatar name={authorName} userId={userId} />
            <span className="flex-1 rounded-full bg-gray-100 px-4 py-2.5 text-sm text-gray-500">{ui("Share something with {0}…", {0: ui(label)})}
            </span>
            <span className="hidden items-center gap-1 text-sm font-semibold text-brand sm:flex">
              <Icon name="write" className="h-4 w-4" />{ui("Post")}</span>
          </button>
        )}
        {notice && <p role="status" className="rounded-2xl bg-green-50 px-4 py-2.5 text-sm font-medium text-green-800">{ui(notice)}</p>}

        {/* Feed */}
        <section aria-labelledby="category-posts-heading">
          <div className="mb-2 flex items-baseline justify-between px-1">
            <h2 id="category-posts-heading" className="section-title">
              {filter ? ui("Posts in {0}", { 0: filter }) : ui("Latest")}
            </h2>
            {!loading && !loadError && <span className="muted">{ui("{0} posts", {0: total})}</span>}
          </div>
          {loading ? <p role="status" className="muted px-1 py-6">{ui("Loading posts…")}</p> : loadError ? (
            <p role="alert" className="px-1 text-danger">{ui(loadError)} <button onClick={refresh} className="underline">{ui("Retry")}</button></p>
          ) : posts.length === 0 && housingActive ? (
            <div className="card px-6 py-12 text-center">
              <p className="font-semibold">{ui("No posts match these filters")}</p>
              <p className="muted mt-1">{ui("Try a wider price range or distance.")}</p>
              <button type="button" onClick={resetHousing} className="btn-secondary mt-4">{ui("Reset price and distance")}</button>
            </div>
          ) : posts.length === 0 ? (
            <div className="card px-6 py-12 text-center">
              <p className="font-semibold">{filter ? ui("Nothing in {0} yet", { 0: filter }) : ui("Nothing here yet")}</p>
              <p className="muted mt-1">{ui("Start the conversation. Your post shows up here right away.")}</p>
              <button type="button" onClick={() => setEditor("new")} className="btn-primary mt-4">{ui("Write a post")}</button>
            </div>
          ) : (
            <ul className="card divide-y divide-gray-100 overflow-hidden">
              {posts.filter((post) => !reported.has(post.id)).map((post) => (
                <li key={post.id} id={`post-${post.id}`} className={`scroll-mt-24 transition-colors duration-700 ${focusId === post.id ? "bg-brand-soft" : ""}`}>
                  <article className="flex gap-3 px-4 py-4 sm:px-5">
                    <PersonButton userId={post.author_id} name={post.author_name} className="shrink-0 self-start rounded-full">
                      <Avatar name={post.author_name} userId={post.author_id} />
                    </PersonButton>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="min-w-0 truncate text-sm">
                          <PersonButton userId={post.author_id} name={post.author_name} className="font-semibold hover:underline">{post.author_name || ui("BU student")}</PersonButton>
                          <time dateTime={post.created_at} title={new Date(post.created_at).toLocaleString(locale)}
                            className="ml-2 text-gray-500">{timeAgo(post.created_at, language)}</time>
                        </p>
                        {post.author_id === userId ? (
                          <button type="button" onClick={() => { setEditor(post); setNotice(""); }}
                            className="ml-auto text-sm font-medium text-gray-500 hover:text-ink">{ui("Edit")}</button>
                        ) : (
                          <ReportButton postId={post.id} onReported={hideReported} />
                        )}
                      </div>
                      {(post.tag || post.rent_usd != null || post.distance_mi != null) && (
                        <p className="mt-1 flex flex-wrap gap-1.5">
                          {post.tag && <span className="tag">{post.tag}</span>}
                          {post.rent_usd != null && <span className="tag">{ui("{0}/mo", { 0: dollars(post.rent_usd, locale) })}</span>}
                          {post.distance_mi != null && (
                            <span className="tag"><Icon name="pin" className="h-3 w-3" />{Number(post.distance_mi) === 0
                              ? ui("On campus") : ui("{0} mi from campus", { 0: Number(post.distance_mi) })}</span>
                          )}
                        </p>
                      )}
                      <h3 className="mt-2 break-words text-[17px] font-bold leading-snug">{post.title}</h3>
                      <p className="mt-1 break-words whitespace-pre-wrap text-[15px] leading-relaxed text-gray-700">{post.body}</p>
                      <PostImages paths={post.image_paths ?? []} />
                      <PostFiles files={post.files} />
                      <PostComments postId={post.id} userId={userId} authorName={authorName} postAuthorId={post.author_id} postAuthorName={post.author_name}
                        actions={post.author_id !== userId && (
                          <Link href={`/messages?with=${encodeURIComponent(post.author_id)}`}
                            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-medium text-gray-500 hover:bg-gray-100 hover:text-ink">
                            <Icon name="message" className="h-[18px] w-[18px]" />{ui("Message")}
                          </Link>
                        )} />
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          )}
          {!loading && total > pageSize && (
            <div className="mt-4 flex items-center justify-between">
              <button type="button" disabled={page === 0} onClick={() => changePage(page - 1)} className="btn-secondary">{ui("Newer")}</button>
              <span className="muted">{ui("Page {0} of {1}", {0: page + 1, 1: Math.ceil(total / pageSize)})}</span>
              <button type="button" disabled={(page + 1) * pageSize >= total} onClick={() => changePage(page + 1)}
                className="btn-secondary">{ui("Older")}</button>
            </div>
          )}
        </section>
      </div>

      {/* Right column (big screens) */}
      <aside className="hidden xl:block">
        <div className="sticky top-6 space-y-4">
          {filterPanel}
          {filter ? <FollowButton category={slug} filter={filter} /> : (
            <section className="card p-5">
              <h2 className="section-title">{ui("Get notified")}</h2>
              <p className="muted mt-1">{ui("Pick a filter, then follow it to get an email when someone posts there.")}</p>
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}

function PostEditor({ slug, userId, authorName, post, onSaved, onCancel }: {
  slug: CategorySlug;
  userId: string;
  authorName: string;
  post: Post | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { t: ui } = useLanguage();
  const supabase = useSupabase();
  const [saving, setSaving] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [imagePaths, setImagePaths] = useState<string[]>(post?.image_paths ?? []);
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const uploads = useRef(new Map<string, string>());
  const [files, setFiles] = useState<PostFile[]>(Array.isArray(post?.files) ? post.files : []);
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const fileUploads = useRef(new Map<string, string>());
  const [tagValue, setTagValue] = useState(post?.tag ?? "");
  const [housing, setHousing] = useState<HousingDraft>({
    rent: post?.rent_usd != null ? String(post.rent_usd) : "", address: "", found: null,
  });
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || processing) return;
    const fields = new FormData(event.currentTarget);
    const title = String(fields.get("title")).trim();
    const body = String(fields.get("body")).trim();
    const tag = String(fields.get("tag") ?? "").trim();
    if (!title || !body) {
      setError("Enter a title and body.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      // Housing: check the rent and work out the distance before uploading anything.
      let housingValues: { rent_usd: number | null; distance_mi: number | null } | null = null;
      if (slug === "housing") {
        const rentUsd = parseRent(housing.rent);
        const plan = plannedDistance(housing, tag, post);
        let miles = plan.miles;
        if (plan.source === "unchecked") {
          const found = await findAddress(housing.address.trim());
          setHousing((current) => ({ ...current, found }));
          miles = found.miles;
        }
        housingValues = { rent_usd: rentUsd, distance_mi: miles };
      }
      const uploaded: string[] = [];
      for (const image of pendingImages) {
        if (image.file.size > MAX_IMAGE_BYTES) throw new Error(IMAGE_SIZE_ERROR);
        // Keep successful uploads for retry if a later upload or post save fails.
        let uploadedPath = uploads.current.get(image.id);
        if (!uploadedPath) {
          const path = `${userId}/${crypto.randomUUID()}.${image.file.type === "image/webp" ? "webp" : "png"}`;
          const { error: uploadError } = await supabase.storage.from(IMAGE_BUCKET).upload(path, image.file, {
            contentType: image.file.type, upsert: false,
          });
          if (uploadError) throw new Error("Photo upload failed. Check your connection and Storage setup.");
          uploadedPath = path;
          uploads.current.set(image.id, path);
        }
        uploaded.push(uploadedPath);
      }
      const uploadedFiles: PostFile[] = [];
      for (const item of pendingFiles) {
        if (item.file.size > MAX_FILE_BYTES) throw new Error(FILE_SIZE_ERROR);
        let path = fileUploads.current.get(item.id);
        if (!path) {
          const next = `${userId}/${crypto.randomUUID()}.pdf`;
          const { error: uploadError } = await supabase.storage.from(FILE_BUCKET).upload(next, item.file, {
            contentType: "application/pdf", upsert: false,
          });
          if (uploadError) throw new Error("PDF upload failed. Check your connection and try again.");
          path = next;
          fileUploads.current.set(item.id, next);
        }
        uploadedFiles.push({ path, name: cleanFileName(item.file.name), size: item.file.size });
      }
      const values: Record<string, unknown> = { title, body, tag: tag || null,
        image_paths: [...imagePaths, ...uploaded] };
      // Newer columns are only sent when used, so other posts still save on an older database.
      const allFiles = [...files, ...uploadedFiles];
      if (allFiles.length || post?.files?.length) values.files = allFiles;
      if (housingValues) Object.assign(values, housingValues);
      const query = post
        ? supabase.from("posts").update(values).eq("id", post.id).eq("author_id", userId).eq("category", slug)
        : supabase.from("posts").insert({ ...values, category: slug, author_name: authorName });
      const { data: saved, error: saveError } = await query.select("id").single();
      if (saveError) throw saveErrorMessage(saveError) ? new Error(NEEDS_DB_UPDATE) : saveError;
      if (!post) {
        // New post: email people who follow a matching filter. Doesn't block posting.
        void fetch("/api/notify-followers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ postId: saved.id }),
        }).catch(() => {});
      }
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your post. Check your BU account and try again.");
      setSaving(false);
    }
  }

  const inputClass = "input";
  const tagLabel = { academics: "Course / Major", sports: "Sport type", housing: "Neighborhood" }[slug];

  return (
    <form onSubmit={save} className="card p-5 ring-2 ring-brand/20">
      <h3 className="mb-4 text-lg font-semibold">{post ? ui("Edit your post") : ui("Create a post")}</h3>
      <fieldset disabled={saving || processing} className="space-y-4">
        <label className="block text-sm font-medium">{ui("Title")}<input name="title" required maxLength={200} defaultValue={post?.title} className={inputClass} />
        </label>
        {slug === "academics" ? (
          <AcademicPicker initial={post?.tag ?? ""} inputClass={inputClass} />
        ) : (
          <TagPicker slug={slug} label={ui(tagLabel)} initial={post?.tag ?? ""} inputClass={inputClass} onValue={setTagValue} />
        )}
        {slug === "housing" && (
          <HousingDetails draft={housing} onChange={setHousing} tag={tagValue} saved={post} disabled={saving || processing} />
        )}
        <label className="block text-sm font-medium">{ui("Body")}<textarea name="body" required rows={6} maxLength={20000} defaultValue={post?.body} className={inputClass} />
        </label>
        <PostImagePicker existing={imagePaths} pending={pendingImages} onExistingChange={setImagePaths}
          onPendingChange={setPendingImages} busy={processing || saving} onBusyChange={setProcessing} />
        <PostFilePicker existing={files} pending={pendingFiles} onExistingChange={setFiles}
          onPendingChange={setPendingFiles} busy={processing || saving} />
        <div className="flex gap-3">
          <button type="submit" className="btn-primary">
            {saving ? ui("Saving…") : post ? ui("Save changes") : ui("Publish post")}
          </button>
          <button type="button" onClick={onCancel} className="btn-secondary">{ui("Cancel")}</button>
        </div>
      </fieldset>
      {error && <p role="alert" className="mt-3 text-red-700">{ui(error)}</p>}
    </form>
  );
}


// Sports and Housing: pick the sport / neighborhood from a fixed list, so the
// filter buttons find the post. "Other" opens a box to type a new one.
function TagPicker({ slug, label, initial, inputClass, onValue }: {
  slug: "sports" | "housing";
  label: string;
  initial: string;
  inputClass: string;
  onValue?: (value: string) => void;  // the saved value, whenever it changes
}) {
  const { t: ui } = useLanguage();
  const options: readonly string[] = FILTERS[slug].allOptions ?? FILTERS[slug].options;
  const startsListed = initial === "" || options.includes(initial);
  const [choice, setChoice] = useState(startsListed ? initial : "Other");
  const [custom, setCustom] = useState(startsListed ? "" : initial);
  const valueOf = (nextChoice: string, nextCustom: string) => nextChoice === "Other" ? nextCustom.trim() || "Other" : nextChoice;
  const value = valueOf(choice, custom);

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium">{ui(label)}
        <select required value={choice} onChange={(event) => { setChoice(event.target.value); onValue?.(valueOf(event.target.value, custom)); }}
          className={inputClass}>
          <option value="" disabled>{ui("Choose ")}{slug === "sports" ? ui("a sport") : ui("a neighborhood")}</option>
          {options.map((option) => <option key={option} value={option}>{ui(option)}</option>)}
        </select>
      </label>
      {choice === "Other" && (
        <label className="block text-sm">
          {slug === "sports" ? ui("Which sport?") : ui("Which neighborhood?")}{ui("(optional)")}<input value={custom} maxLength={100} onChange={(event) => { setCustom(event.target.value); onValue?.(valueOf(choice, event.target.value)); }}
            placeholder={slug === "sports" ? ui("e.g. Table tennis") : ui("e.g. Somerville")} className={inputClass} />
        </label>
      )}
      <input type="hidden" name="tag" value={value} />
    </div>
  );
}

// Academics: college → major → optional course, saved as "CAS · Economics · EC 101".
function AcademicPicker({ initial, inputClass }: { initial: string; inputClass: string }) {
  const { t: ui } = useLanguage();
  const parsed = parseAcademicTag(initial);
  const [college, setCollege] = useState(parsed.college);
  const [major, setMajor] = useState(parsed.major);
  const [course, setCourse] = useState(parsed.course);
  // Older posts with a free-typed tag keep it unless the author picks a college
  const value = college
    ? [college, major, course.trim()].filter(Boolean).join(SEP)
    : parsed.college ? "" : initial;

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="block text-sm font-medium">{ui("College")}<select required value={college}
          onChange={(event) => { setCollege(event.target.value); setMajor(""); }}
          className={inputClass}>
          <option value="" disabled>{ui("Choose a college")}</option>
          {COLLEGES.map((c) => <option key={c.code} value={c.code}>{c.code}: {ui(c.name)}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">{ui("Major")}<select required value={major} disabled={!college}
          onChange={(event) => setMajor(event.target.value)} className={inputClass}>
          <option value="" disabled>{ui("Choose a major")}</option>
          {majorsOf(college).map((m) => <option key={m} value={m}>{ui(m)}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">{ui("Course (optional)")}<input value={course} maxLength={20} placeholder={ui("e.g. EC 101")}
          onChange={(event) => setCourse(event.target.value.replaceAll("·", ""))} className={inputClass} />
      </label>
      <input type="hidden" name="tag" value={value} />
    </div>
  );
}

const notSetUp = "Following isn't set up yet (run the new database file).";

// "Follow Soccer": get an email when a new post matches this filter.
function FollowButton({ category, filter }: { category: CategorySlug; filter: string }) {
  const { t: ui } = useLanguage();
  const supabase = useSupabase();
  const [followId, setFollowId] = useState<number | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    void supabase.from("follows").select("id").eq("category", category).eq("filter_value", filter)
      .maybeSingle().then(({ data, error: loadError }) => {
        if (ignore) return;
        if (loadError) setError(notSetUp);
        setFollowId(data?.id ?? null);
      });
    return () => { ignore = true; };
  }, [supabase, category, filter]);

  async function toggle() {
    setBusy(true);
    setError("");
    if (followId) {
      const { error: deleteError } = await supabase.from("follows").delete().eq("id", followId);
      if (deleteError) setError("Could not unfollow.");
      else setFollowId(null);
    } else {
      const { data, error: insertError } = await supabase.from("follows")
        .insert({ category, filter_value: filter }).select("id").single();
      if (insertError) setError("Could not follow.");
      else setFollowId(data.id);
    }
    setBusy(false);
  }

  if (followId === undefined) return null;
  return (
    <div className="card space-y-2 p-5">
      <button type="button" onClick={() => void toggle()} disabled={busy || error === notSetUp}
        aria-pressed={Boolean(followId)}
        className={`w-full ${followId ? "btn-secondary" : "btn-primary"}`}>
        <Icon name="bell" className="h-4 w-4" />
        {followId ? ui("Following {0}", { 0: filter }) : ui("Follow {0}", { 0: filter })}
      </button>
      <p className="muted">
        {followId ? ui("We'll email you when a new post matches. Manage in My settings.") : ui("Get an email when a new post matches this filter.")}
      </p>
      {error && <p role="alert" className="text-sm text-danger">{ui(error)}</p>}
    </div>
  );
}
