import { Suspense } from "react";
import { notFound } from "next/navigation";
import { feedbackAccess } from "@/lib/admin/feedback-access";
import FeedbackInbox from "./FeedbackInbox";

export const metadata = { title: "Feedback · Korean Community @BU", robots: { index: false, follow: false } };

async function AuthorizedInbox() {
  if (await feedbackAccess() !== "admin") notFound();
  return <FeedbackInbox />;
}

export default function AdminFeedbackPage() {
  return <Suspense fallback={null}><AuthorizedInbox /></Suspense>;
}
