import type { ReactNode } from "react";

/** The night sky at the top of a page, ending at the lit edge of the Earth. Use with <Header hero />. */
export function Hero({ children, width = "max-w-[1240px]", className = "" }: { children: ReactNode; width?: string; className?: string }) {
  return (
    <div className={`night horizon ${className}`}>
      <div className={`relative z-10 mx-auto ${width} px-5 pb-24 pt-9 sm:pb-28 sm:pt-12`}>{children}</div>
    </div>
  );
}

export const HERO_TITLE = "font-head text-[40px] font-extrabold leading-[1.02] tracking-[-0.04em] sm:text-[62px]";
export const HERO_LEAD = "mt-4 max-w-[60ch] font-text text-[20px] leading-[1.48] text-ink-soft sm:text-[22px]";
