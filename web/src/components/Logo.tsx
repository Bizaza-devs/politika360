type Props = { tone?: "dark" | "light"; className?: string; showWordmark?: boolean };

/** Three equal arcs (three viewpoints) + a coral dot in the gap (you). */
export function LogoMark({ tone = "dark", className = "h-8 w-8" }: Omit<Props, "showWordmark">) {
  const stroke = tone === "dark" ? "#0b1f3a" : "#ffffff";
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <g fill="none" stroke={stroke} strokeWidth="6" strokeLinecap="round">
        <path d="M36.99 8.53 A24 24 0 0 1 54.83 39.42" />
        <path d="M49.83 48.06 A24 24 0 0 1 14.17 48.06" />
        <path d="M9.17 39.42 A24 24 0 0 1 27.01 8.53" />
      </g>
      <circle cx="32" cy="8" r="4.5" fill="#ff6b57" />
    </svg>
  );
}

export function Logo({ tone = "dark", className = "", showWordmark = true }: Props) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark tone={tone} />
      {showWordmark && (
        <span
          className={`font-display text-xl font-semibold tracking-tight ${tone === "dark" ? "text-navy-900" : "text-white"}`}
        >
          Politika<span className={tone === "dark" ? "text-coral-600" : "text-coral-500"}>360</span>
        </span>
      )}
      <span className="sr-only">Politika360</span>
    </span>
  );
}
