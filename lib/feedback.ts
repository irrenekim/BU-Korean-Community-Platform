// Feedback kinds and statuses, shared by the Feedback page and My settings.

export type Kind = "bug" | "idea" | "other";
export type FeedbackItem = { id: number; author_name: string; kind: Kind; page: string | null; message: string; status: "new" | "seen" | "fixed"; created_at: string };

export const KINDS: { value: Kind; label: string; hint: string }[] = [
  { value: "bug", label: "Something's broken", hint: "What did you do, and what happened instead?" },
  { value: "idea", label: "Idea", hint: "What would make the site more useful for you?" },
  { value: "other", label: "Other", hint: "Anything else you want the team to know." },
];

export const FEEDBACK_STATUS: Record<FeedbackItem["status"], { label: string; className: string }> = {
  new: { label: "New", className: "bg-gray-100 text-gray-600" },
  seen: { label: "Team saw it", className: "bg-brand-soft text-brand-dark" },
  fixed: { label: "Fixed", className: "bg-green-100 text-green-800" },
};
