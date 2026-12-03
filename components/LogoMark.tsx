// The site logo: our own Boston terrier (an original drawing, not BU's mascot)
// on a BU-red rounded square. The red stays fixed so the dog shows on every theme.
export default function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 72 72" className={className} aria-hidden="true" focusable="false">
      <rect width="72" height="72" rx="18" fill="#C8102E" />
      <g transform="translate(6 6) scale(0.833)"><TerrierFace /></g>
    </svg>
  );
}

export function TerrierFace() {
  const ink = "#15171E";
  return (
    <g>
      <path d="M14 8 L26 25 Q36 21 46 25 L58 8 Q62 22 60 34 Q60 52 48 59 Q36 65 24 59 Q12 52 12 34 Q10 22 14 8 Z" fill={ink} />
      <path d="M17.5 15 L24 24.5 L18.5 28 Z" fill="#F4C7CF" />
      <path d="M54.5 15 L48 24.5 L53.5 28 Z" fill="#F4C7CF" />
      <path d="M33.5 24 Q36 22.5 38.5 24 L40.5 43 Q36 45 31.5 43 Z" fill="#fff" />
      <ellipse cx="36" cy="51" rx="11" ry="8" fill="#fff" />
      <circle cx="26" cy="37" r="4" fill="#fff" />
      <circle cx="46" cy="37" r="4" fill="#fff" />
      <circle cx="26.6" cy="37.4" r="2.3" fill={ink} />
      <circle cx="45.4" cy="37.4" r="2.3" fill={ink} />
      <ellipse cx="36" cy="46.5" rx="4.6" ry="3" fill={ink} />
      <path d="M36 49.5v3M32 54q4 3 8 0" fill="none" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );
}
