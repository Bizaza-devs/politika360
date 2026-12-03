"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Highlighter } from "lucide-react";
import { aiExplains, markTerms, matchExplain, parseMarked, type Explain, type Feed, type NewsItem, type Segment } from "@/lib/types";
import { ExplainNote, type NoteState } from "./ExplainNote";
import { Coverage } from "./Coverage";
import { CountUp } from "./CountUp";
import { Ticker } from "./Ticker";
import { Filci } from "./Filci";
import { StoryExplainer } from "./StoryExplainer";

const tz = "Europe/Budapest";
const dateFmt = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", timeZone: tz });
const timeFmt = new Intl.DateTimeFormat("hu-HU", { hour: "2-digit", minute: "2-digit", timeZone: tz });
const dayFmt = new Intl.DateTimeFormat("hu-HU", { weekday: "long", timeZone: tz });
const HL = "p360";

/** "15:22" today, "tegnap 21:04", otherwise weekday + time – relative to the last build (every 30 min). */
function when(iso: string, ref: string) {
  const d = new Date(iso);
  const day = (x: Date) => x.toLocaleDateString("hu-HU", { timeZone: tz });
  const r = new Date(ref);
  if (day(d) === day(r)) return timeFmt.format(d);
  if (day(d) === day(new Date(r.getTime() - 864e5))) return `tegnap ${timeFmt.format(d)}`;
  return `${dayFmt.format(d)} ${timeFmt.format(d)}`;
}

type Props = { news: NewsItem[]; explains: Record<string, Explain>; feed: Feed | null };

export function NewsReader({ news, explains, feed }: Props) {
  const reduce = useReducedMotion();
  const [note, setNote] = useState<NoteState>({ kind: "empty" });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pending, setPending] = useState<{ x: number; y: number; text: string; range: Range } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const thinkTimer = useRef<number | undefined>(undefined);

  const outletName = useCallback((id: string) => feed?.outlets.find((o) => o.id === id)?.name ?? id, [feed]);
  const stories = useMemo(() => feed?.stories ?? [], [feed]);
  const lead = stories[0];
  // Checked explanations win over the pipeline's AI ones when both exist.
  const aiMap = useMemo(() => aiExplains(stories, (id) => outletName(id).replace(/­/g, "")), [stories, outletName]);
  const allExplains = useMemo(() => ({ ...aiMap, ...explains }), [aiMap, explains]);

  const paint = (range: Range | null) => {
    if (typeof CSS === "undefined" || !("highlights" in CSS)) return;
    const reg = (CSS as unknown as { highlights: Map<string, unknown> }).highlights;
    if (!range) return reg.delete(HL);
    reg.set(HL, new (window as unknown as { Highlight: new (r: Range) => unknown }).Highlight(range));
  };

  const clearActive = () =>
    document.querySelectorAll(".term-mark[data-active]").forEach((n) => {
      n.removeAttribute("data-active");
      n.classList.remove("draw");
    });

  const show = useCallback((state: NoteState) => {
    setNote(state);
    setSheetOpen(true);
    noteRef.current?.scrollTo({ top: 0 });
  }, []);

  const openTerm = useCallback(
    (id: string, el?: Element | null) => {
      const e = allExplains[id];
      if (!e) return;
      clearActive();
      (el ?? document.querySelector(`[data-term="${id}"]`))?.setAttribute("data-active", "");
      paint(null);
      show({ kind: "explain", explain: e });
    },
    [allExplains, show],
  );

  // The account panel (Filci) can open a saved term.
  useEffect(() => {
    const onOpen = (e: Event) => openTerm((e as CustomEvent<string>).detail);
    window.addEventListener("p360:open-term", onOpen);
    return () => window.removeEventListener("p360:open-term", onOpen);
  }, [openTerm]);

  // Free selection anywhere on the reading surface -> floating "Magyarázd el" button.
  useEffect(() => {
    const onUp = () =>
      requestAnimationFrame(() => {
        const sel = window.getSelection();
        const text = sel?.toString().trim() ?? "";
        if (!sel || sel.rangeCount === 0 || text.length < 2 || text.length > 160) return setPending(null);
        const range = sel.getRangeAt(0);
        if (!rootRef.current?.contains(range.commonAncestorContainer)) return setPending(null);
        if (noteRef.current?.contains(range.commonAncestorContainer)) return setPending(null);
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
    const node = range.commonAncestorContainer;
    const scope = (node.nodeType === 1 ? (node as Element) : node.parentElement)?.closest("article, li, section");
    const touched = scope
      ? Array.from(scope.querySelectorAll<HTMLElement>("[data-term]")).find((el) => range.intersectsNode(el))
      : null;
    const hit = (touched && allExplains[touched.dataset.term!]) || matchExplain(text, explains) || matchExplain(text, aiMap);
    clearActive();
    paint(range);
    window.getSelection()?.removeAllRanges();
    setPending(null);
    if (hit) return show({ kind: "explain", explain: hit });
    const near = scope
      ? Array.from(new Set(Array.from(scope.querySelectorAll<HTMLElement>("[data-term]")).map((el) => el.dataset.term!)))
          .map((id) => allExplains[id])
          .filter(Boolean)
      : [];
    // Filci thinks for a moment, then says honestly that this one is not covered yet.
    show({ kind: "thinking", text });
    window.dispatchEvent(new CustomEvent("p360:thinking", { detail: true }));
    window.clearTimeout(thinkTimer.current);
    thinkTimer.current = window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent("p360:thinking", { detail: false }));
      setNote({ kind: "unknown", text, suggestions: near.slice(0, 6) });
    }, 1100);
  };

  const close = () => {
    setSheetOpen(false);
    setNote({ kind: "empty" });
    paint(null);
    clearActive();
  };

  const openNews = (slug: string) => {
    setSheetOpen(false);
    document.getElementById(slug)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const renderSegs = (segs: Segment[]): ReactNode =>
    segs.map((s, k) =>
      s.kind === "text" ? (
        <span key={k}>{s.text}</span>
      ) : (
        <button key={k} type="button" data-term={s.id} className="term-mark" onClick={(ev) => openTerm(s.id, ev.currentTarget)}>
          {s.text}
        </button>
      ),
    );

  return (
    <div ref={rootRef}>
      {/* HERO: the story most outlets are writing about right now. */}
      <section className="hero-night relative overflow-hidden text-white">
        <span aria-hidden className="hero-numeral">360</span>
        <div className="relative mx-auto max-w-[1240px] px-5 pb-14 pt-10 sm:pb-20 sm:pt-14">
          <motion.p
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex items-center gap-2 font-head text-[15px] font-semibold text-white/80"
          >
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-marker opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-marker" />
            </span>
            {lead ? `Erről írt most a legtöbb lap: ${lead.reports.length} a ${feed!.outlets.length}-ból` : "A nap hírei"}
          </motion.p>

          {lead && (
            <>
              <motion.h1
                initial={reduce ? false : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1, type: "spring", stiffness: 120, damping: 20 }}
                className="mt-5 max-w-[17ch] font-head text-[34px] font-extrabold leading-[1.04] tracking-[-0.035em] [overflow-wrap:break-word] sm:text-[60px] lg:text-[80px]"
              >
                {renderSegs(markTerms(lead.title, explains))}
              </motion.h1>
              <p className="mt-4 font-head text-[14px] text-white/60">
                {outletName(lead.reports[0].outlet)} címe, {when(lead.reports[0].published, feed!.generatedAt)}. A többiek saját
                címét a nevükre mutatva látod.
              </p>
              <div className="mt-8 max-w-[1000px]">
                <Coverage outlets={feed!.outlets} reported={lead.reports.map((r) => r.outlet)} size="lg" tone="night" />
                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-head text-[14px]">
                  {lead.reports.map((r) => (
                    <li key={r.url}>
                      <a href={r.url} target="_blank" rel="noopener" title={r.title} className="text-white underline decoration-white/40 underline-offset-[3px] hover:decoration-marker">
                        {outletName(r.outlet)}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-8 max-w-[1000px]">
                <StoryExplainer story={lead} tone="night" expanded onOpenTerm={(id, el) => openTerm(id, el)} />
              </div>
            </>
          )}

          <div className="mt-12 flex flex-wrap items-end justify-between gap-8">
            <dl className="flex gap-10 font-head">
              <div>
                <dt className="text-[13px] text-white/60">lap</dt>
                <dd className="text-[40px] font-extrabold leading-none tabular-nums text-marker">
                  <CountUp to={feed?.outlets.length ?? 0} />
                </dd>
              </div>
              <div>
                <dt className="text-[13px] text-white/60">politikai cím, 48 óra</dt>
                <dd className="text-[40px] font-extrabold leading-none tabular-nums">
                  <CountUp to={stories.reduce((a, s) => a + s.reports.length, 0)} />
                </dd>
              </div>
              <div>
                <dt className="text-[13px] text-white/60">elmagyarázott fogalom</dt>
                <dd className="text-[40px] font-extrabold leading-none tabular-nums">
                  <CountUp to={Object.keys(allExplains).length} />
                </dd>
              </div>
            </dl>
            <div className="flex items-center gap-4">
              <p className="max-w-[26ch] text-right font-text text-[19px] italic leading-snug text-white/85">
                Jelölj ki bármit, amit nem értesz. Elmagyarázom.
              </p>
              <Filci state="idle" size={120} followPointer label="Filci integet" />
            </div>
          </div>
        </div>
      </section>

      {feed && (
        <Ticker items={stories.slice(1, 15).map((s) => ({ title: s.title, url: s.reports[0].url, outlet: outletName(s.reports[0].outlet) }))} />
      )}

      <div className="mx-auto grid max-w-[1240px] gap-x-14 px-5 pt-12 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          {/* LIVE: all stories from the outlets. */}
          {stories.length > 1 && (
            <section aria-labelledby="friss" className="pb-16">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h2 id="friss" className="font-head text-[34px] font-extrabold tracking-[-0.03em]">
                  Friss hírek, {feed!.outlets.length} lapból
                </h2>
                <p className="font-head text-[13px] text-ink-soft">Frissítve {when(feed!.generatedAt, feed!.generatedAt)}, félóránként</p>
              </div>
              <p className="mt-2 max-w-[62ch] font-text text-[17px] leading-snug text-ink-soft">
                A címeket a lapok írták, mi csak összegyűjtjük, és egybevonjuk, ami ugyanarról szól. A sárga cellák mutatják,
                melyik lap írt róla. A fontosabb hírekhez az AI rövid, semleges összefoglalót és fogalommagyarázatot ír a
                lapok címei alapján; ezt mindig jelöljük.
              </p>
              <ol className="mt-6">
                {stories.slice(1, 26).map((s) => (
                  <li key={s.id} id={s.id} className="group scroll-mt-6 border-t border-ink/12 py-5">
                    <h3 className="font-head text-[21px] font-bold leading-[1.22] tracking-[-0.015em]">
                      {renderSegs(markTerms(s.title, explains))}
                    </h3>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-head text-[13px] text-ink-soft">
                      <Coverage outlets={feed!.outlets} reported={s.reports.map((r) => r.outlet)} />
                      <span>
                        {s.reports.length === 1 ? "Egy lap:" : `${s.reports.length} lap:`}{" "}
                        {s.reports.map((r, k) => (
                          <span key={r.url}>
                            {k > 0 && ", "}
                            <a href={r.url} target="_blank" rel="noopener" title={r.title} className="font-semibold text-ink underline underline-offset-[3px] hover:bg-marker">
                              {outletName(r.outlet)}
                            </a>
                          </span>
                        ))}
                      </span>
                      <span aria-hidden>/</span>
                      <time dateTime={s.latest}>{when(s.latest, feed!.generatedAt)}</time>
                    </div>
                    <StoryExplainer story={s} onOpenTerm={(id, el) => openTerm(id, el)} />
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* EXPLAINED: our own short reports with every key term explained. */}
          <section aria-labelledby="elmagyarazva" className="border-t-2 border-ink pt-8">
            <h2 id="elmagyarazva" className="font-head text-[34px] font-extrabold tracking-[-0.03em]">
              A hét hírei, elmagyarázva
            </h2>
            <p className="mb-8 mt-2 max-w-[62ch] font-text text-[17px] leading-snug text-ink-soft">
              Ezeket mi írtuk meg röviden, hivatalos forrásokból, és minden fontos fogalmat elmagyaráztunk bennük.
            </p>
            {news.map((n, i) => (
              <article key={n.slug} id={n.slug} className={i === 0 ? "pb-12" : "border-t border-ink/12 py-12"}>
                <p className="font-head text-[13px] text-ink-soft">
                  <span className="font-semibold text-ink">{n.category}</span>
                  <span className="mx-2" aria-hidden>
                    /
                  </span>
                  <time dateTime={n.date}>{dateFmt.format(new Date(`${n.date}T12:00:00Z`))}</time>
                </p>
                <h3 className="mt-2 font-head text-[28px] font-extrabold leading-[1.1] tracking-[-0.025em] sm:text-[32px]">{n.headline}</h3>
                <p className="mt-4 font-text text-[20px] leading-[1.48]">{n.lede}</p>
                <div className="mt-4 max-w-[64ch] space-y-4 font-text text-[18px] leading-[1.62]">
                  {n.body.map((p, j) => (
                    <p key={j}>{renderSegs(parseMarked(p))}</p>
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
          </section>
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
      </div>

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
