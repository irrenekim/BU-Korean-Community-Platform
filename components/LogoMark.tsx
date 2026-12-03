// The site logo: a geometric ㅎ (from 한, as in 한인) on a rounded square.
// It takes the theme color, so it matches whatever color the person picked.
export default function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true" focusable="false">
      <rect width="40" height="40" rx="11" fill="var(--color-brand)" />
      <g fill="none" stroke="var(--color-on-brand)" strokeLinecap="round" strokeWidth="3.4">
        <path d="M16.5 9.5h7" />
        <path d="M10.5 15.5h19" />
        <circle cx="20" cy="25.5" r="6.5" />
      </g>
    </svg>
  );
}
