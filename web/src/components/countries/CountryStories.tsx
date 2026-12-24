"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { CountryStory } from "@/lib/countries";
import { COUNTRY_LANGS } from "@/lib/region";
import { useRegion } from "@/lib/useRegion";

const fmt = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" });
const STEP = 10;

type Props = { stories: CountryStory[]; outlets: { id: string; name: string }[]; code: string };

/**
 * A country's stories. Hungarian readers get our Hungarian headline and summary with every outlet's own headline as the
 * link; everyone else gets the outlets' own headlines, so an Italian reads Italian news in Italian.
 */
export function CountryStories({ stories, outlets, code }: Props) {
  const hungarian = code === "HU";
  const own = useRegion().lang !== "hu" && !hungarian;
  const langs = COUNTRY_LANGS[code];
  const press = langs.length === 1 ? langs[0] : undefined;
  const [topic, setTopic] = useState("");
  const [limit, setLimit] = useState(STEP);
  const topics = [...new Set(stories.map((s) => s.topic).filter((t): t is string => !!t))];
  const inTopic = topic ? stories.filter((s) => s.topic === topic) : stories;
  const nameOf = (id: string) => outlets.find((o) => o.id === id)?.name ?? id;
  const linkCls = "underline decoration-ink/40 underline-offset-[3px] hover:bg-marker hover:decoration-ink";

  return (
    <>
      {topics.length > 1 && (
        <div role="group" aria-label="Téma" className="flex flex-wrap gap-1.5">
          {["", ...topics].map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={topic === t}
              onClick={() => {
                setTopic(t);
                setLimit(STEP);
              }}
              className={`rounded-full px-3.5 py-1.5 font-head text-[14px] font-bold ${topic === t ? "bg-ink text-paper" : "bg-mist text-ink hover:bg-ink/15"}`}
            >
              {t || "Minden téma"}
            </button>
          ))}
        </div>
      )}
      <ol className="mt-4">
        {inTopic.slice(0, limit).map((s) => {
          const translated = Boolean(s.titleHu) && !own;
          const title = (translated && s.titleHu) || s.reports[0].title;
          const titleLang = translated || hungarian ? "hu" : press;
          const showOriginal = translated && !hungarian;
          return (
            <li key={s.id} data-country-story={s.id} className="border-t border-ink/15 py-6 first:border-t-0">
              <p className="font-head text-[13px] text-ink-soft">
                {s.topic && <span className="mr-2.5 font-semibold text-ink">{s.topic}</span>}
                <time dateTime={s.latest}>{fmt.format(new Date(s.latest))}</time>
              </p>
              <h2 lang={titleLang} className="mt-1.5 max-w-[36ch] font-head text-[22px] font-extrabold leading-[1.18] tracking-[-0.02em] sm:text-[25px]">
                {s.href ? (
                  <Link href={s.href} className="hover:underline">
                    {s.titleHu}
                  </Link>
                ) : showOriginal ? (
                  s.titleHu
                ) : (
                  <a href={s.reports[0].url} target="_blank" rel="noopener" className="hover:underline">
                    {hungarian ? (s.titleHu ?? title) : title}
                  </a>
                )}
              </h2>
              {s.summaryHu && !own && <p lang="hu" className="mt-2 max-w-[62ch] font-text text-[18px] leading-[1.5]">{s.summaryHu}</p>}
              <ul className="mt-3 space-y-1.5">
                {s.reports.map((r) => (
                  <li key={r.url} className="font-head text-[14px] leading-snug">
                    <span className="mr-2 font-bold">{nameOf(r.outlet)}</span>
                    <a href={r.url} target="_blank" rel="noopener" lang={showOriginal || s.reports.length > 1 ? press : undefined} className={linkCls}>
                      {showOriginal || s.reports.length > 1 ? r.title : "Az eredeti cikk"}
                      <ArrowUpRight className="ml-0.5 inline h-3.5 w-3.5 align-[-2px]" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
      {inTopic.length > limit && (
        <button type="button" onClick={() => setLimit((n) => n + STEP)} className="rounded-full border-2 border-ink px-5 py-2 font-head text-[14px] font-bold hover:bg-marker">
          Továbbiak <span className="font-semibold text-ink-soft">({inTopic.length - limit})</span>
        </button>
      )}
    </>
  );
}
