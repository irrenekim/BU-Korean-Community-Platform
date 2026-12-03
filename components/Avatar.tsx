"use client";

import { useUser } from "@clerk/nextjs";
import { useAvatar } from "@/lib/avatars";
import { avatarColor, initials } from "@/lib/format";

// A person's profile photo if they uploaded one (My account → Manage account),
// otherwise their initials. Pass userId so everyone sees the same photo.
export default function Avatar({ name, userId, size = "md" }: {
  name: string | null | undefined; userId?: string | null; size?: "sm" | "md" | "lg";
}) {
  const { user } = useUser();
  const own = Boolean(userId && user?.id === userId);
  // Your own photo comes straight from your account, so a new photo shows right away.
  const shared = useAvatar(own ? null : userId);
  const photo = own ? (user?.hasImage ? user.imageUrl : null) : shared;
  const box = size === "sm" ? "h-7 w-7 text-[11px]" : size === "lg" ? "h-20 w-20 text-2xl" : "h-9 w-9 text-xs";
  if (photo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={photo} alt="" aria-hidden loading="lazy" referrerPolicy="no-referrer"
        className={`shrink-0 rounded-full bg-gray-100 object-cover ring-1 ring-gray-200 ${box}`} />
    );
  }
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-semibold ${box} ${avatarColor(name)}`}>
      {initials(name)}
    </span>
  );
}
