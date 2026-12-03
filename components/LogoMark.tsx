// The site logo: a friendly tiger (호랑이), Korea's favorite animal, on a dark rounded square.
export default function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 72" className={className} aria-hidden="true" focusable="false">
      <rect width="72" height="72" rx="18" fill="#15171E" />
      <TigerFace />
    </svg>
  );
}

export function TigerFace() {
  const ink = "#15171E";
  const fur = "#F08A24";
  return (
    <g>
      <circle cx="17" cy="21" r="8" fill={fur} />
      <circle cx="55" cy="21" r="8" fill={fur} />
      <circle cx="17" cy="21" r="3.8" fill={ink} />
      <circle cx="55" cy="21" r="3.8" fill={ink} />
      <circle cx="36" cy="39" r="23" fill={fur} />
      <path d="M36 17v7M29 18.5l2 6M43 18.5l-2 6" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M14 36h7M14.5 43h6.5M58 36h-7M57.5 43h-6.5" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="36" cy="49" rx="11" ry="8" fill="#fff" />
      <circle cx="28" cy="36" r="2.6" fill={ink} />
      <circle cx="44" cy="36" r="2.6" fill={ink} />
      <path d="M32.5 45h7l-3.5 3.6z" fill={ink} />
      <path d="M36 48.6v2.6M32.4 53q3.6 2.6 7.2 0" fill="none" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
    </g>
  );
}
