import { feedbackAccess } from "@/lib/admin/feedback-access";

const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
export async function GET() {
  try {
    return Response.json({ isAdmin: await feedbackAccess() === "admin" }, { headers });
  } catch {
    return Response.json({ isAdmin: false }, { status: 503, headers });
  }
}
