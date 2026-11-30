"use client";

import { X } from "lucide-react";
import type { Explain, NewsItem } from "@/lib/types";
import { Diagram } from "./Diagram";
import { asset } from "@/lib/asset";

export type NoteState =
  | { kind: "empty" }
  | { kind: "explain"; explain: Explain }
  | { kind: "unknown"; text: string; suggestions: Explain[] };

type Props = {
  state: NoteState;
  news: NewsItem[];
  onOpenTerm: (id: string) => void;
  onOpenNews: (slug: string) => void;
  onClose: () => void;
};

export function ExplainNote({ state, news, onOpenTerm, onOpenNews, onClose }: Props) {
  if (state.kind === "empty") {
    return (
      <div className="px-6 py-7 text-ink-soft">
        <p className="font-head text-[15px] font-semibold text-ink">Itt jelenik meg a magyarázat.</p>
        <p className="mt-2 font-text text-[16px] leading-relaxed">
          Jelölj ki egy szót vagy mondatot a hírekben, vagy koppints egy{" "}
          <span className="term-mark">aláhúzott kifejezésre</span>.
        </p>
      </div>
    );
  }

  if (state.kind === "unknown") {
    return (
      <div className="px-6 py-6">
        <Head title={`„${state.text.length > 60 ? state.text.slice(0, 57) + "…" : state.text}”`} onClose={onClose} />
        <div className="mt-4 flex items-start gap-3">
          <img src={asset("/mascot/think.webp")} alt="" width={56} height={56} className="-mt-1 h-14 w-14 shrink-0" />
          <p className="font-text text-[16px] leading-relaxed">
            Erre még nincs ellenőrzött magyarázatunk. Az élő AI-magyarázat az app indulásával jön, és az is csak forrással
            válaszol.
          </p>
        </div>
        {state.suggestions.length > 0 && (
          <>
            <p className="mt-5 font-head text-[13px] font-semibold">Ebben a hírben ezeket már elmagyaráztuk:</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {state.suggestions.map((s) => (
                <li key={s.id}>
                  <button onClick={() => onOpenTerm(s.id)} className="chip">
                    {s.term}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    );
  }

  const e = state.explain;
  return (
    <article className="px-6 py-6" aria-live="polite">
      <Head title={e.term} onClose={onClose} />

      <p className="mt-4 font-text text-[17px] leading-[1.55]">{e.short}</p>

      <section className="mt-5">
        <h4 className="font-head text-[13px] font-semibold">Például</h4>
        <p className="mt-1 font-text text-[16px] italic leading-[1.55] text-ink">{e.example}</p>
      </section>

      {e.diagram && <Diagram d={e.diagram} />}

      <section className="mt-5">
        <h4 className="font-head text-[13px] font-semibold">Hogyan függ össze?</h4>
        <p className="mt-1 font-text text-[16px] leading-[1.55]">{e.why}</p>
        {e.connections && e.connections.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {e.connections.map((c) => {
              const target = c.newsSlug ? news.find((n) => n.slug === c.newsSlug) : null;
              if (c.newsSlug && !target) return null;
              return (
                <li key={c.label}>
                  <button
                    className={c.newsSlug ? "chip chip-news" : "chip"}
                    onClick={() => (c.termId ? onOpenTerm(c.termId) : c.newsSlug && onOpenNews(c.newsSlug))}
                  >
                    {c.newsSlug ? `Hír: ${c.label}` : c.label}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="mt-6 border-t border-ink/15 pt-3 text-[12px] text-ink-soft">
        Forrás:{" "}
        {e.sources.map((s, i) => (
          <span key={s.url}>
            {i > 0 && ", "}
            <a href={s.url} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
              {s.publisher}
            </a>
          </span>
        ))}
      </p>
    </article>
  );
}

function Head({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <h3 className="font-head text-[22px] font-bold leading-tight tracking-[-0.01em]">
        <span className="marker-static">{title}</span>
      </h3>
      <button onClick={onClose} aria-label="Magyarázat bezárása" className="-mr-2 -mt-1 rounded p-2 text-ink-soft hover:text-ink">
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}
