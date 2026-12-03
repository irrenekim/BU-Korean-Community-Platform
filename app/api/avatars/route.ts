import { auth, clerkClient } from "@clerk/nextjs/server";

// Profile photos for the people shown on a page (post authors, commenters, friends).
// Only photos people uploaded themselves in "Manage account"; everyone else keeps their initials.
const USER_ID = /^user_[A-Za-z0-9]{1,64}$/;

export async function GET(request: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ avatars: {} }, { status: 401, headers: { "Cache-Control": "private, no-store" } });

  const asked = (new URL(request.url).searchParams.get("ids") ?? "").split(",");
  const ids = [...new Set(asked.filter((id) => USER_ID.test(id)))].slice(0, 100);
  if (ids.length === 0) return Response.json({ avatars: {} }, { headers: { "Cache-Control": "private, max-age=300" } });

  try {
    const clerk = await clerkClient();
    const { data: users } = await clerk.users.getUserList({ userId: ids, limit: ids.length });
    const avatars: Record<string, string> = {};
    for (const user of users) if (user.hasImage && user.imageUrl) avatars[user.id] = user.imageUrl;
    // Photos change rarely, so the browser can reuse this answer for a few minutes.
    return Response.json({ avatars }, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (error) {
    console.error("avatars failed:", error);
    return Response.json({ avatars: {} }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
