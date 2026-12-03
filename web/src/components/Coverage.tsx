"use client";

import { motion, useReducedMotion } from "motion/react";

type Props = {
  outlets: { id: string; name: string }[];
  reported: string[];
  /** Sources the pipeline could not reach this time: drawn dashed, never counted as "did not report". */
  failed?: string[];
  size?: "lg" | "sm";
  tone?: "night" | "paper";
};

/**
 * Which of the outlets covered a story: one cell per outlet, lit in highlighter yellow when it did.
 * The signature element of the site ("every side of the story"); outlets are never labelled politically.
 */
export function Coverage({ outlets, reported, failed = [], size = "sm", tone = "paper" }: Props) {
  const reduce = useReducedMotion();
  const set = new Set(reported);
  const down = new Set(failed);
  const label = `${reported.length} forrás írt róla a ${outlets.length}-ból`;

  if (size === "sm") {
    return (
      <span className="inline-flex items-center gap-[3px]" role="img" aria-label={label} title={label}>
        {outlets.map((o) => (
          <span
            key={o.id}
            title={down.has(o.id) ? `${o.name.replace(/­/g, "")}: most nem elérhető` : o.name.replace(/­/g, "")}
            className={`h-3 w-[7px] rounded-[2px] ${
              set.has(o.id)
                ? "bg-marker ring-1 ring-ink/70"
                : down.has(o.id)
                  ? "border border-dashed border-ink/40"
                  : tone === "night"
                    ? "bg-white/15"
                    : "bg-ink/12"
            }`}
          />
        ))}
      </span>
    );
  }

  return (
    <div>
      <ul className="grid grid-cols-4 gap-1 sm:grid-cols-7 sm:gap-1.5 lg:grid-cols-13" aria-label={label}>
        {outlets.map((o, i) => {
          const on = set.has(o.id);
          return (
            <motion.li
              key={o.id}
              initial={reduce ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 + i * 0.045, type: "spring", stiffness: 260, damping: 24 }}
              className={`relative flex h-11 items-end sm:h-14 overflow-hidden rounded-md px-1.5 pb-1.5 font-head text-[11.5px] font-semibold leading-[1.1] ${
                on
                  ? "text-ink"
                  : tone === "night"
                    ? `text-white/45 ring-1 ring-inset ${down.has(o.id) ? "ring-white/30 [border-style:dashed] border border-white/30" : "ring-white/15"}`
                    : "text-ink-soft ring-1 ring-inset ring-ink/15"
              }`}
            >
              {on && (
                <motion.span
                  aria-hidden
                  className="absolute inset-0 origin-left bg-marker"
                  initial={reduce ? false : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: 0.6 + i * 0.045, duration: 0.5, ease: [0.6, 0, 0.2, 1] }}
                />
              )}
              <span className="relative">{o.name}</span>
              {!on && down.has(o.id) && <span className="relative ml-auto self-start text-[10px] font-normal">n.&nbsp;e.</span>}
              <span className="sr-only">{on ? " – írt róla" : down.has(o.id) ? " – most nem elérhető" : " – nem írt róla"}</span>
            </motion.li>
          );
        })}
      </ul>
    </div>
  );
}
