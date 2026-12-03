"use client";

import { useEffect, useState } from "react";
import { Bookmark, BookmarkCheck, Sparkles, X } from "lucide-react";
import type { Explain, NewsItem } from "@/lib/types";
import { Diagram } from "./Diagram";
import { Filci } from "./Filci";
import { isSaved, SAVED_EVENT, toggleSaved } from "@/lib/saved";

export type NoteState =
  | { kind: "empty" }
  | { kind: "thinking"; text: string }
  | { kind: "explain"; explain: Explain }
  | { kind: "unknown"; text: string; suggestions: Explain[] };

type Props = {
  state: NoteState;
  news: NewsItem[];
  onOpenTerm: (id: string) => void;
  onOpenNews: (slug: string) => void;
  onClose: () => void;
};

const quote = (t: string) => `„${t.length > 60 ? t.slice(0, 57) + "…" : t}”`;

export function ExplainNote({ state, news, onOpenTerm, onOpenNews, onClose }: Props) {
  if (state.kind === "empty") {
    return (
      <div className="flex items-start gap-3 px-6 py-7">
        <Filci state="idle" size={64} settleAfterMs={4000} />
        <div>
          <p className="font-head text-[16px] font-bold">Itt jelenik meg a magyarázat.</p>
          <p className="mt-1.5 font-text text-[16px] leading-relaxed text-ink-soft">
            Jelölj ki egy szót vagy mondatot, vagy koppints egy <span className="term-mark">aláhúzott kifejezésre</span>.
          </p>
        </div>
      </div>
    );
  }

  if (state.kind === "thinking") {
    return (
      <div className="px-6 py-6" aria-live="polite" aria-busy="true">
        <Head title={quote(state.text)} onClose={onClose} />
        <div className="mt-4 flex items-center gap-3">
          <Filci state="thinking" size={72} />
          <p className="font-text text-[17px] italic">Gondolkodom…</p>
        </div>
      </div>
    );
  }

  if (state.kind === "unknown") {
    return (
      <div className="px-6 py-6" aria-live="polite">
        <Head title={quote(state.text)} onClose={onClose} />
        <div className="mt-4 flex items-start gap-3">
          <Filci state="curious" size={72} className="-mt-1 shrink-0" />
          <p className="font-text text-[16px] leading-relaxed">
            Erre még nincs ellenőrzött magyarázatom. Az élő AI-magyarázat az app indulásával jön, és az is csak forrással
            válaszol.
          </p>
        </div>
        {state.suggestions.length > 0 && (
          <>
            <p className="mt-5 font-head text-[13px] font-semibold">Itt ezeket már elmagyaráztam:</p>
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
      {e.ai && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-ink/25 px-2.5 py-0.5 font-head text-[12px] font-semibold text-ink-soft">
          <Sparkles className="h-3.5 w-3.5" aria-hidden /> AI-magyarázat, nem ellenőriztük kézzel
        </p>
      )}
      <p className="mt-4 font-text text-[17px] leading-[1.55]">{e.short}</p>

      {e.example && (
        <section className="mt-5">
          <h4 className="font-head text-[13px] font-semibold">Például</h4>
          <p className="mt-1 font-text text-[16px] italic leading-[1.55]">{e.example}</p>
        </section>
      )}

      {e.diagram && <Diagram d={e.diagram} />}

      {e.storyTitle && (
        <section className="mt-5">
          <h4 className="font-head text-[13px] font-semibold">Ebben a hírben szerepel</h4>
          <p className="mt-1 font-text text-[16px] leading-[1.55]">{e.storyTitle}</p>
        </section>
      )}

      {(e.why || (e.connections && e.connections.length > 0)) && (
      <section className="mt-5">
        <h4 className="font-head text-[13px] font-semibold">Hogyan függ össze?</h4>
        {e.why && <p className="mt-1 font-text text-[16px] leading-[1.55]">{e.why}</p>}
        {e.connections && e.connections.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {e.connections.map((c) => {
              if (c.newsSlug && !news.some((n) => n.slug === c.newsSlug)) return null;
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
      )}

      <div className="mt-6 flex items-center justify-between gap-3 border-t border-ink/15 pt-3">
        <p className="text-[12px] text-ink-soft">
          {e.ai ? "A hírről írt:" : "Forrás:"}{" "}
          {e.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 && ", "}
              <a href={s.url} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
                {s.publisher}
              </a>
            </span>
          ))}
        </p>
        <SaveButton id={e.id} term={e.term} />
      </div>
    </article>
  );
}

function SaveButton({ id, term }: { id: string; term: string }) {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const sync = () => setSaved(isSaved(id));
    sync();
    window.addEventListener(SAVED_EVENT, sync);
    return () => window.removeEventListener(SAVED_EVENT, sync);
  }, [id]);
  return (
    <button
      type="button"
      onClick={() => toggleSaved(id, term)}
      aria-pressed={saved}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-ink px-3 py-1 font-head text-[13px] font-bold ${
        saved ? "bg-marker" : "bg-paper hover:bg-marker"
      }`}
    >
      {saved ? <BookmarkCheck className="h-4 w-4" aria-hidden /> : <Bookmark className="h-4 w-4" aria-hidden />}
      {saved ? "Elmentve" : "Mentés"}
    </button>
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
