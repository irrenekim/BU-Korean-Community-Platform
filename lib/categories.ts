// One place to define the three category tabs.
// The navbar, homepage, and category pages all read from this list.
export const categories = [
  {
    slug: "academics",
    label: "Academics",
    emoji: "📚",
    description: "Find study partners and share course tips.",
  },
  {
    slug: "sports",
    label: "Sports",
    emoji: "⚽",
    description: "Join pickup games and watch parties.",
  },
  {
    slug: "housing",
    label: "Housing",
    emoji: "🏠",
    description: "Find roommates and housing near BU.",
  },
] as const;

export type CategorySlug = (typeof categories)[number]["slug"];
