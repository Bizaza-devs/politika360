/** Three equal arcs (three viewpoints) + a highlighter dot in the gap (you, marking what you want explained). */
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={`text-ink ${className}`} aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round">
        <path d="M36.99 8.53 A24 24 0 0 1 54.83 39.42" />
        <path d="M49.83 48.06 A24 24 0 0 1 14.17 48.06" />
        <path d="M9.17 39.42 A24 24 0 0 1 27.01 8.53" />
      </g>
      <circle cx="32" cy="8" r="5.5" fill="#ffe14a" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark />
      <span className="font-head text-[18px] font-extrabold tracking-[-0.03em] text-ink min-[400px]:text-[21px]">Politika360</span>
    </span>
  );
}
