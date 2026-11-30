"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Highlighter } from "lucide-react";
import { matchExplain, parseMarked, type Explain, type NewsItem } from "@/lib/types";
import { ExplainNote, type NoteState } from "./ExplainNote";

const dateFmt = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", timeZone: "Europe/Budapest" });
const HL = "p360";

type Props = { news: NewsItem[]; explains: Record<string, Explain>; demoTermId?: string };

export function NewsReader({ news, explains, demoTermId }: Props) {
  const [note, setNote] = useState<NoteState>(() =>
    demoTermId && explains[demoTermId] ? { kind: "explain", explain: explains[demoTermId] } : { kind: "empty" },
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pending, setPending] = useState<{ x: number; y: number; text: string; range: Range } | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);

  const paint = (range: Range | null) => {
    if (typeof CSS === "undefined" || !("highlights" in CSS)) return;
    const reg = (CSS as unknown as { highlights: Map<string, unknown> }).highlights;
    if (!range) return reg.delete(HL);
    reg.set(HL, new (window as unknown as { Highlight: new (r: Range) => unknown }).Highlight(range));
  };

  const show = useCallback((state: NoteState) => {
    setNote(state);
    setSheetOpen(true);
    noteRef.current?.scrollTo({ top: 0 });
  }, []);

  const openTerm = useCallback(
    (id: string, el?: Element | null) => {
      const e = explains[id];
      if (!e) return;
      document.querySelectorAll(".term-mark[data-active]").forEach((n) => {
        n.removeAttribute("data-active");
        n.classList.remove("draw");
      });
      (el ?? document.querySelector(`[data-term="${id}"]`))?.setAttribute("data-active", "");
      paint(null);
      show({ kind: "explain", explain: e });
    },
    [explains, show],
  );

  // Demo: open one explanation on load so the first thing you see is the product working.
  useEffect(() => {
    if (!demoTermId || !explains[demoTermId]) return;
    const el = document.querySelector(`[data-term="${demoTermId}"]`);
    el?.setAttribute("data-active", "");
    el?.classList.add("draw");
  }, [demoTermId, explains]);

  // Free selection inside the feed -> floating "Magyarázd el" button.
  useEffect(() => {
    const onUp = () =>
      requestAnimationFrame(() => {
        const sel = window.getSelection();
        const text = sel?.toString().trim() ?? "";
        if (!sel || sel.rangeCount === 0 || text.length < 2 || text.length > 160) return setPending(null);
        const range = sel.getRangeAt(0);
        if (!feedRef.current?.contains(range.commonAncestorContainer)) return setPending(null);
        const r = range.getBoundingClientRect();
        setPending({ x: r.left + r.width / 2, y: r.top, text, range: range.cloneRange() });
      });
    const onScroll = () => setPending(null);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("keyup", onUp);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("keyup", onUp);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const explainSelection = () => {
    if (!pending) return;
    const { text, range } = pending;
    const article = (range.commonAncestorContainer as Element).parentElement?.closest("article") ??
      (range.commonAncestorContainer as Element).closest?.("article");
    // Prefer a pre-marked term that the selection touches.
    const touched = article
      ? Array.from(article.querySelectorAll<HTMLElement>("[data-term]")).find((el) => range.intersectsNode(el))
      : null;
    const hit = (touched && explains[touched.dataset.term!]) || matchExplain(text, explains);
    document.querySelectorAll(".term-mark[data-active]").forEach((n) => n.removeAttribute("data-active"));
    paint(range);
    window.getSelection()?.removeAllRanges();
    setPending(null);
    if (hit) return show({ kind: "explain", explain: hit });
    const inArticle = article
      ? Array.from(new Set(Array.from(article.querySelectorAll<HTMLElement>("[data-term]")).map((el) => el.dataset.term!)))
          .map((id) => explains[id])
          .filter(Boolean)
      : [];
    show({ kind: "unknown", text, suggestions: inArticle.slice(0, 6) });
  };

  const close = () => {
    setSheetOpen(false);
    setNote({ kind: "empty" });
    paint(null);
    document.querySelectorAll(".term-mark[data-active]").forEach((n) => n.removeAttribute("data-active"));
  };

  const openNews = (slug: string) => {
    setSheetOpen(false);
    document.getElementById(slug)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="mx-auto grid max-w-[1180px] gap-x-14 px-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div ref={feedRef} className="min-w-0">
        {news.map((n, i) => (
          <article key={n.slug} id={n.slug} className={i === 0 ? "pb-14" : "border-t border-ink/12 py-12"}>
            <p className="font-head text-[13px] text-ink-soft">
              <span className="font-semibold text-ink">{n.category}</span>
              <span className="mx-2" aria-hidden>
                /
              </span>
              <time dateTime={n.date}>{dateFmt.format(new Date(`${n.date}T12:00:00Z`))}</time>
            </p>
            <h2
              className={`mt-2 font-head font-extrabold tracking-[-0.025em] text-ink ${
                i === 0 ? "text-[34px] leading-[1.05] sm:text-[48px]" : "text-[26px] leading-[1.12] sm:text-[30px]"
              }`}
            >
              {n.headline}
            </h2>
            <p className={`mt-4 font-text text-ink ${i === 0 ? "text-[21px] leading-[1.45]" : "text-[19px] leading-[1.5]"}`}>
              {n.lede}
            </p>
            <div className="mt-4 max-w-[64ch] space-y-4 font-text text-[18px] leading-[1.62] text-ink">
              {n.body.map((p, j) => (
                <p key={j}>
                  {parseMarked(p).map((s, k) =>
                    s.kind === "text" ? (
                      <span key={k}>{s.text}</span>
                    ) : (
                      <button
                        key={k}
                        type="button"
                        data-term={s.id}
                        className="term-mark"
                        onClick={(ev) => openTerm(s.id, ev.currentTarget)}
                      >
                        {s.text}
                      </button>
                    ),
                  )}
                </p>
              ))}
            </div>
            <p className="mt-5 font-head text-[13px] text-ink-soft">
              Forrás:{" "}
              <a href={n.source.url} target="_blank" rel="noopener" className="font-semibold text-ink underline underline-offset-[3px]">
                {n.source.publisher}
              </a>
              {n.furtherReading && n.furtherReading.length > 0 && (
                <>
                  <span className="mx-2" aria-hidden>
                    /
                  </span>
                  Bővebben:{" "}
                  {n.furtherReading.map((f, k) => (
                    <span key={f.url}>
                      {k > 0 && ", "}
                      <a href={f.url} target="_blank" rel="noopener" className="underline underline-offset-[3px] hover:text-ink">
                        {f.publisher}
                      </a>
                    </span>
                  ))}
                </>
              )}
            </p>
          </article>
        ))}
      </div>

      {/* Desktop: sticky margin note. Mobile: bottom sheet. */}
      <aside
        aria-label="Magyarázat"
        className={`note-panel fixed inset-x-0 bottom-0 z-40 max-h-[78vh] lg:sticky lg:inset-auto lg:top-6 lg:z-auto lg:block lg:max-h-[calc(100vh-3rem)] lg:self-start ${
          sheetOpen ? "translate-y-0" : "translate-y-full lg:translate-y-0"
        }`}
      >
        <div ref={noteRef} className="note-paper max-h-[78vh] overflow-y-auto lg:max-h-[calc(100vh-3rem)]">
          <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-ink/20 lg:hidden" />
          <ExplainNote state={note} news={news} onOpenTerm={(id) => openTerm(id)} onOpenNews={openNews} onClose={close} />
        </div>
      </aside>

      {pending && (
        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={explainSelection}
          className="explain-btn"
          style={{ left: pending.x, top: pending.y }}
        >
          <Highlighter className="h-4 w-4" aria-hidden /> Magyarázd el
        </button>
      )}
    </div>
  );
}
