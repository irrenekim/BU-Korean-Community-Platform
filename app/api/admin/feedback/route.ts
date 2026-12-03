import { createClient } from "@supabase/supabase-js";
import { feedbackAccess } from "@/lib/admin/feedback-access";

const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
function respond(body: unknown, status = 200) {
  return Response.json(body, { status, headers });
}

export async function GET(request: Request) {
  try {
    const access = await feedbackAccess();
    if (access !== "admin") return respond({ error: "Access denied." }, access === "guest" ? 401 : 403);
    const value = new URL(request.url).searchParams.get("page") ?? "0";
    if (!/^\d{1,5}$/.test(value)) return respond({ error: "Invalid page." }, 400);
    const page = Number(value);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) return respond({ error: "Feedback is unavailable." }, 503);
    // A separate server-only client: never mix this key with a user session.
    const database = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error, count } = await database.from("feedback")
      .select("id,author_name,kind,page,message,status,created_at", { count: "exact" })
      .order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(page * 50, page * 50 + 49);
    if (error) return respond({ error: "Feedback is unavailable." }, 503);
    return respond({ items: data ?? [], total: count ?? 0 });
  } catch {
    return respond({ error: "Feedback is unavailable." }, 503);
  }
}
