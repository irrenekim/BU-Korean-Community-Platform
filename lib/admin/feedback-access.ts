import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";

// Never use client-provided emails or editable user metadata for authorization.
// FEEDBACK_ADMIN_EMAILS overrides these initial administrators; an empty value disables all access.
const initialAdmins = "az01056071249@gmail.com,bostonuniv@likelion.org,kimirene@bu.edu";
export async function feedbackAccess(): Promise<"guest" | "member" | "admin"> {
  const { userId } = await auth();
  if (!userId) return "guest";
  const allowed = new Set((process.env.FEEDBACK_ADMIN_EMAILS ?? initialAdmins).split(",")
    .map((email) => email.trim().toLowerCase()).filter(Boolean));
  if (!allowed.size) return "member";
  const user = await currentUser();
  const email = user?.primaryEmailAddress;
  return user?.id === userId && email?.verification?.status === "verified"
    && allowed.has(email.emailAddress.trim().toLowerCase()) ? "admin" : "member";
}
