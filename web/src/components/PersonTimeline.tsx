"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Period } from "@/lib/people";
import { huDate } from "@/lib/people";

/** A story linked from a period: written-out ones open here, headline clusters at the first outlet. */
export type PeriodStory = { id: string; title: string; date: string; href: string; external: boolean; outlets: string };

export type TimelinePeriod = Period & { stories: PeriodStory[] };

const span = (p: Period) => (p.to == null ? `${huDate(p.from)} óta` : p.from === p.to ? huDate(p.from) : `${huDate(p.from)}–${huDate(p.to)}`);

/**
 * The life story read top to bottom: each period's years and short title sit beside it (above it on phones), and
 * periods slide in one by one as they scroll into view. With reduced motion, or without JavaScript, all are shown.
 */
export function PersonTimeline({ periods }: { periods: TimelinePeriod[] }) {
  const root = useRef<HTMLOListElement>(null);
  // Indexes still waiting to be revealed; empty until mounted, so the server HTML shows every period.
  const [hidden, setHidden] = useState<Set<number>>(new Set());

  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const items = [...el.querySelectorAll<HTMLElement>("[data-period]")];
    const below = items.filter((it) => it.getBoundingClientRect().top > window.innerHeight * 0.9).map((it) => Number(it.dataset.period));
    if (!below.length) return;
    const start = window.setTimeout(() => setHidden(new Set(below)), 0);
    const io = new IntersectionObserver(
      (entries) => {
        const shown = entries.filter((e) => e.isIntersecting).map((e) => Number((e.target as HTMLElement).dataset.period));
        if (!shown.length) return;
        setHidden((h) => {
          const next = new Set(h);
          shown.forEach((i) => next.delete(i));
          return next;
        });
        entries.filter((e) => e.isIntersecting).forEach((e) => io.unobserve(e.target));
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    items.forEach((it) => io.observe(it));
    return () => {
      window.clearTimeout(start);
      io.disconnect();
    };
  }, []);

  return (
    <ol ref={root} className="relative mt-8" aria-label="Életút időrendben">
      {periods.map((p, i) => {
        const off = hidden.has(i);
        return (
          <li
            key={`${p.from}-${i}`}
            data-period={i}
            data-shown={off ? "false" : "true"}
            className="relative grid gap-x-8 border-l-2 border-ink pb-10 pl-6 last:pb-2 sm:grid-cols-[200px_minmax(0,1fr)] sm:border-l-0 sm:pl-0"
          >
            {/* Years and title: beside the text on wide screens (with the line between), above it on phones. */}
            <div className="sm:border-r-2 sm:border-ink sm:pr-6 sm:text-right">
              <span
                aria-hidden="true"
                className={`absolute top-1.5 -left-[9px] size-4 rounded-full border-2 border-ink transition-colors duration-500 sm:left-[193px] ${off ? "bg-paper" : "bg-marker"}`}
              />
              <p className="font-head text-[13px] font-bold uppercase tracking-[0.12em] text-ink-soft">{span(p)}</p>
              <h3 lang="hu" className="mt-1 hyphens-auto font-head text-[18px] font-extrabold leading-[1.2] tracking-[-0.01em] [overflow-wrap:anywhere]">
                {p.title}
              </h3>
            </div>
            <div
              className={`mt-2 transition-[opacity,transform] duration-700 ease-out motion-reduce:transition-none sm:mt-0 ${
                off ? "translate-y-6 opacity-0" : "translate-y-0 opacity-100"
              }`}
            >
              <p className="font-text text-[18px] leading-[1.6]">
                {p.sentences.map((s, k) => (
                  <span key={k}>
                    {s.text}
                    {s.refs.map((r) => (
                      <a
                        key={r}
                        href={p.sources[r]?.url}
                        target="_blank"
                        rel="noopener"
                        className="ml-0.5 align-super font-head text-[11px] font-bold text-ink-soft hover:text-ink"
                        aria-label={`Forrás: ${p.sources[r]?.publisher}, ${p.sources[r]?.title}`}
                      >
                        [{r + 1}]
                      </a>
                    ))}{" "}
                  </span>
                ))}
              </p>
              <ol className="mt-3 space-y-1 font-head text-[13px] leading-snug text-ink-soft">
                {p.sources.map((s, k) => (
                  <li key={s.url}>
                    {k + 1}.{" "}
                    <a href={s.url} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
                      {s.publisher}: {s.title}
                    </a>
                  </li>
                ))}
              </ol>
              {p.stories.length > 0 && (
                <div className="mt-4 rounded-xl bg-note px-4 py-3">
                  <p className="font-head text-[12.5px] font-bold uppercase tracking-[0.12em]">Cikkek ebből az időszakból</p>
                  <ul className="mt-2 space-y-1.5">
                    {p.stories.map((s) => (
                      <li key={s.id} className="font-head text-[15px] leading-snug">
                        {s.external ? (
                          <a href={s.href} target="_blank" rel="noopener" className="font-semibold underline underline-offset-2 hover:bg-marker">
                            {s.title}
                          </a>
                        ) : (
                          <Link href={s.href} className="font-semibold underline underline-offset-2 hover:bg-marker">
                            {s.title}
                          </Link>
                        )}{" "}
                        <span className="text-[13px] text-ink-soft">
                          · {s.date}
                          {s.outlets ? ` · ${s.outlets}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
