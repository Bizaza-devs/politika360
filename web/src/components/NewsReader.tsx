"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Highlighter } from "lucide-react";
import {
  aiExplains,
  aiTermId,
  markTerms,
  matchExplain,
  parseMarked,
  writeUp,
  type Category,
  type Explain,
  type Feed,
  type FeedStory,
  type NewsItem,
  type Segment,
} from "@/lib/types";
import { ExplainNote, type NoteContext, type NoteState } from "./ExplainNote";
import { Coverage } from "./Coverage";
import { CountUp } from "./CountUp";
import { Ticker } from "./Ticker";
import { Joey } from "./Joey";
import { StoryArticle } from "./StoryArticle";
import { StoryRow } from "./StoryRow";
import { EXPLAIN_API, requestLive } from "@/lib/liveExplain";

const tz = "Europe/Budapest";
const dateFmt = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", timeZone: tz });
const timeFmt = new Intl.DateTimeFormat("hu-HU", { hour: "2-digit", minute: "2-digit", timeZone: tz });
const dayFmt = new Intl.DateTimeFormat("hu-HU", { weekday: "long", timeZone: tz });
const HL = "p360";
const CATEGORIES: Category[] = ["Magyarország", "EU", "Világ"];
const ROWS_STEP = 7; // raw headlines shown at a time
const STORIES_STEP = 4; // written-out stories shown at a time

type Tab = "Mind" | Category;

/** "15:22" today, "tegnap 21:04", otherwise weekday + time – relative to the last data update. */
function when(iso: string, ref: string) {
  const d = new Date(iso);
  const day = (x: Date) => x.toLocaleDateString("hu-HU", { timeZone: tz });
  const r = new Date(ref);
  if (day(d) === day(r)) return timeFmt.format(d);
  if (day(d) === day(new Date(r.getTime() - 864e5))) return `tegnap ${timeFmt.format(d)}`;
  return `${dayFmt.format(d)} ${timeFmt.format(d)}`;
}

const newestFirst = (a: FeedStory, b: FeedStory) => b.latest.localeCompare(a.latest);

/** The hero: the Hungarian story most sources covered in the last 12 hours (newest wins a tie). */
function pickLead(stories: FeedStory[], ref: string): FeedStory | undefined {
  const since = Date.parse(ref) - 12 * 3600e3;
  const recent = stories.filter((s) => s.group === "hu" && Date.parse(s.latest) >= since);
  const pool = recent.length ? recent : stories.filter((s) => s.group === "hu");
  return [...pool].sort((a, b) => b.reports.length - a.reports.length || newestFirst(a, b))[0] ?? stories[0];
}

type Props = { news: NewsItem[]; explains: Record<string, Explain>; feed: Feed | null };

export function NewsReader({ news, explains, feed }: Props) {
  const reduce = useReducedMotion();
  const [note, setNote] = useState<NoteState>({ kind: "empty" });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pending, setPending] = useState<{ x: number; y: number; text: string; range: Range } | null>(null);
  const [tab, setTab] = useState<Tab>("Mind");
  const [rowLimit, setRowLimit] = useState(ROWS_STEP);
  const [storyLimit, setStoryLimit] = useState(STORIES_STEP);
  const liveSeq = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const thinkTimer = useRef<number | undefined>(undefined);

  const ref = feed?.generatedAt ?? new Date().toISOString();
  const at = (iso: string) => when(iso, ref);
  const outlets = useMemo(() => feed?.outlets ?? [], [feed]);
  const failed = useMemo(() => (feed?.failed ?? []).map((f) => f.id), [feed]);
  const outletName = useCallback((id: string) => outlets.find((o) => o.id === id)?.name ?? id, [outlets]);
  const plainName = useCallback((id: string) => outletName(id).replace(/­/g, ""), [outletName]);
  const stories = useMemo(() => feed?.stories ?? [], [feed]);
  const lead = useMemo(() => pickLead(stories, ref), [stories, ref]);
  const leadAi = lead ? writeUp(lead) : null;
  const written = useMemo(() => stories.filter((s) => writeUp(s)).sort(newestFirst), [stories]);
  const headlines = useMemo(() => stories.filter((s) => !writeUp(s)).sort(newestFirst), [stories]);
  const inTab = (c: Category) => tab === "Mind" || c === tab;
  const writtenInTab = written.filter((s) => inTab(writeUp(s)!.category));
  const writtenShown = writtenInTab.slice(0, storyLimit);
  const rowsInTab = headlines.filter((s) => inTab(s.category));
  const rowsShown = rowsInTab.slice(0, rowLimit);
  const newsShown = news.filter((n) => inTab(n.category));
  const count = (c: Tab) =>
    c === "Mind" ? stories.length + news.length : stories.filter((s) => (writeUp(s)?.category ?? s.category) === c).length + news.filter((n) => n.category === c).length;
  const groupNames = (g: string) => outlets.filter((o) => o.group === g).map((o) => o.name.replace(/­/g, ""));

  // Checked explanations win over the pipeline's AI ones when both exist.
  const aiMap = useMemo(() => aiExplains(stories, plainName), [stories, plainName]);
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
      (el?.matches(".term-mark") ? el : document.querySelector(`[data-term="${id}"]`))?.setAttribute("data-active", "");
      paint(null);
      show({ kind: "explain", explain: e });
    },
    [allExplains, show],
  );

  // The account panel (Joey) can open a saved term.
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

  /**
   * Explains a selection in the context of the article around it: a term it touches (with what
   * that term means in this story), otherwise what the selected paragraph means and why it matters.
   */
  const explainSelection = () => {
    if (!pending) return;
    const { text, range } = pending;
    const node = range.commonAncestorContainer;
    const el = node.nodeType === 1 ? (node as Element) : node.parentElement;
    const storyEl = el?.closest<HTMLElement>("[data-story]");
    const story = storyEl ? stories.find((s) => s.id === storyEl.dataset.story) : undefined;
    const ai = story ? writeUp(story) : null;
    const newsItem = news.find((n) => n.slug === el?.closest<HTMLElement>("[data-news]")?.dataset.news);
    const para = el?.closest<HTMLElement>("[data-para]")?.dataset.para;

    let context: NoteContext | undefined;
    if (story && ai) {
      context = {
        title: ai.headline,
        note: ai.notes[para != null ? Number(para) : 0] || undefined,
        why: ai.why,
        sources: story.reports.map((r) => ({ publisher: plainName(r.outlet), url: r.url })),
      };
    } else if (newsItem) {
      context = { title: newsItem.headline, sources: [{ publisher: newsItem.source.publisher, url: newsItem.source.url }] };
    } else if (story) {
      context = { title: story.title, sources: story.reports.map((r) => ({ publisher: plainName(r.outlet), url: r.url })) };
    }

    const scope = storyEl ?? el?.closest("article, li, section");
    const touched = scope
      ? Array.from(scope.querySelectorAll<HTMLElement>("[data-term]")).find((t) => range.intersectsNode(t))
      : null;
    const storyTerms = story && ai ? ai.terms.map((_, n) => aiMap[aiTermId(story.id, n)]).filter(Boolean) : [];
    const hit =
      (touched && allExplains[touched.dataset.term!]) ||
      matchExplain(text, explains) ||
      (storyTerms.length ? matchExplain(text, Object.fromEntries(storyTerms.map((t) => [t.id, t]))) : null) ||
      (!story ? matchExplain(text, aiMap) : null);

    clearActive();
    paint(range);
    window.getSelection()?.removeAllRanges();
    setPending(null);
    if (hit) return show({ kind: "explain", explain: hit, context });
    const paragraphNote: NoteState | null =
      ai && context && (context.note || context.why) ? { kind: "context", text, context, suggestions: storyTerms } : null;
    // Without the live explainer, the pre-written paragraph note is the best answer for story text.
    if (paragraphNote && !EXPLAIN_API) return show(paragraphNote);

    const near = scope
      ? Array.from(new Set(Array.from(scope.querySelectorAll<HTMLElement>("[data-term]")).map((t) => t.dataset.term!)))
          .map((id) => allExplains[id])
          .filter(Boolean)
      : [];
    const unknown: NoteState = { kind: "unknown", text, suggestions: near.slice(0, 6) };
    show({ kind: "thinking", text });
    window.dispatchEvent(new CustomEvent("p360:thinking", { detail: true }));
    window.clearTimeout(thinkTimer.current);
    const done = (state: NoteState) => {
      window.dispatchEvent(new CustomEvent("p360:thinking", { detail: false }));
      setNote(state);
    };

    // Nothing pre-written fits: ask the live explainer with the best context we have. Written stories send
    // the paragraph; headline-only stories send their headline, outlets and date.
    if (EXPLAIN_API) {
      const seq = ++liveSeq.current;
      const around = el?.closest<HTMLElement>("[data-para], p, h1, h3, h4");
      const paragraph = ai ? (around?.innerText ?? ai.lede) : newsItem ? (around?.innerText ?? newsItem.lede) : "";
      requestLive({
        text,
        storyId: story?.id ?? newsItem?.slug,
        title: context?.title ?? "",
        paragraph,
        outlets: story ? story.reports.map((r) => plainName(r.outlet)).join(", ") : (newsItem?.source.publisher ?? ""),
        date: story ? story.latest.slice(0, 10) : (newsItem?.date ?? ""),
      }).then((r) => {
        if (seq !== liveSeq.current) return; // a newer selection replaced this one
        if (r.ok) return done({ kind: "live", text, live: r.data, context });
        // The Worker could not answer: a story's pre-written paragraph note still helps.
        done(paragraphNote ?? { ...unknown, reason: r.message || undefined });
      });
      return;
    }
    // Joey thinks for a moment, then says honestly that this one is not covered yet.
    thinkTimer.current = window.setTimeout(() => done(unknown), 1100);
  };

  const close = () => {
    liveSeq.current++; // ignore a live answer that arrives after closing
    setSheetOpen(false);
    setNote({ kind: "empty" });
    paint(null);
    clearActive();
  };

  const openNews = (slug: string) => {
    setSheetOpen(false);
    setTab("Mind");
    requestAnimationFrame(() => document.getElementById(slug)?.scrollIntoView({ behavior: "smooth", block: "start" }));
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
      {/* HERO: the story most sources are writing about right now. */}
      <section className="hero-night relative overflow-hidden text-white">
        <span aria-hidden className="hero-numeral">360</span>
        <div className="relative mx-auto max-w-[1240px] px-5 pb-14 pt-10 sm:pb-16 sm:pt-14">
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
            {lead ? `Erről írnak most a legtöbben: ${lead.reports.length} forrás, ${at(lead.latest)}` : "A nap hírei"}
          </motion.p>

          {lead && (
            <div data-story={lead.id}>
              <motion.h1
                initial={reduce ? false : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1, type: "spring", stiffness: 120, damping: 20 }}
                className="mt-5 max-w-[20ch] font-head text-[34px] font-extrabold leading-[1.04] tracking-[-0.035em] [overflow-wrap:break-word] sm:text-[56px] lg:text-[72px]"
              >
                {leadAi ? leadAi.headline : renderSegs(markTerms(lead.title, explains))}
              </motion.h1>
              {leadAi ? (
                <p className="mt-5 max-w-[60ch] font-text text-[21px] leading-[1.45] text-white/90">{leadAi.lede}</p>
              ) : (
                <p className="mt-4 font-head text-[14px] text-white/60">
                  {plainName(lead.reports[0].outlet)} címe. A többiek saját címét a nevükre mutatva látod.
                </p>
              )}
              <div className="mt-8 max-w-[1000px]">
                <Coverage
                  outlets={outlets.filter((o) => o.group === lead.group)}
                  reported={lead.reports.map((r) => r.outlet)}
                  failed={failed}
                  size="lg"
                  tone="night"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
                  <ul className="flex flex-wrap gap-x-4 gap-y-1 font-head text-[14px]">
                    {lead.reports.map((r) => (
                      <li key={r.url}>
                        <a href={r.url} target="_blank" rel="noopener" title={r.title} className="text-white underline decoration-white/40 underline-offset-[3px] hover:decoration-marker">
                          {plainName(r.outlet)}
                        </a>
                      </li>
                    ))}
                  </ul>
                  {leadAi && (
                    <a href={`#${lead.id}`} className="rounded-full bg-marker px-4 py-2 font-head text-[14px] font-bold text-ink hover:bg-white">
                      Olvasd el, elmagyarázva
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="mt-12 flex flex-wrap items-end justify-between gap-8">
            <dl className="flex gap-10 font-head">
              <div>
                <dt className="text-[13px] text-white/60">forrás</dt>
                <dd className="text-[40px] font-extrabold leading-none tabular-nums text-marker">
                  <CountUp to={outlets.length} />
                </dd>
              </div>
              <div>
                <dt className="text-[13px] text-white/60">történet, {feed?.windowHours ?? 48} óra</dt>
                <dd className="text-[40px] font-extrabold leading-none tabular-nums">
                  <CountUp to={stories.length} />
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
                Jelölj ki bármit, amit nem értesz. A cikk összefüggésében elmagyarázom.
              </p>
              <Joey state="idle" size={120} followPointer label="Joey integet" />
            </div>
          </div>
        </div>
      </section>

      {headlines.length > 0 && (
        <Ticker items={headlines.slice(0, 14).map((s) => ({ title: s.title, url: s.reports[0].url, outlet: plainName(s.reports[0].outlet) }))} />
      )}

      {/* Category filter: applies to every list below. */}
      <nav aria-label="Rovatok" className="sticky top-0 z-30 border-b-2 border-ink bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1240px] gap-1 overflow-x-auto px-5 py-2.5">
          {(["Mind", ...CATEGORIES] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tab === t}
              onClick={() => {
                setTab(t);
                setRowLimit(ROWS_STEP);
                setStoryLimit(STORIES_STEP);
              }}
              className={`shrink-0 rounded-full px-4 py-1.5 font-head text-[14px] font-bold ${
                tab === t ? "bg-ink text-paper" : "text-ink hover:bg-mist"
              }`}
            >
              {t} <span className={`ml-1 font-semibold tabular-nums ${tab === t ? "text-paper/70" : "text-ink-soft"}`}>{count(t)}</span>
            </button>
          ))}
        </div>
      </nav>

      <div className="mx-auto grid max-w-[1240px] gap-x-14 px-5 pt-10 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          {/* 1. WRITTEN OUT: stories the pipeline wrote up from several sources, newest first. */}
          {written.length > 0 && (
            <section aria-labelledby="kiirva" className="pb-12">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h2 id="kiirva" className="scroll-mt-20 font-head text-[34px] font-extrabold tracking-[-0.03em]">
                  Friss hírek, elmagyarázva
                </h2>
                <p className="font-head text-[13px] text-ink-soft">
                  Frissítve <time dateTime={ref}>{at(ref)}</time>, félóránként
                </p>
              </div>
              <p className="mt-2 max-w-[62ch] font-text text-[17px] leading-snug text-ink-soft">
                A legfrissebb elöl. Ezeket a híreket az AI több forrás címei és bevezetői alapján írta meg (magyar hírnél legalább három lapéból), saját
                szavaival és semlegesen (uniós hírnél a hivatalos közlemény alapján), és ahogy több lap ír róluk, újraírja
                őket. Jelölj ki bármit, és a cikk összefüggésében elmagyarázom.
              </p>
              {writtenShown.length === 0 ? (
                <p className="mt-6 font-text text-[17px] italic text-ink-soft">Ebben a rovatban most nincs kiírt hír.</p>
              ) : (
                <div className="mt-4">
                  {writtenShown.map((s) => (
                    <StoryArticle
                      key={s.id}
                      story={s}
                      ai={writeUp(s)!}
                      outlets={outlets}
                      failed={failed}
                      outletName={plainName}
                      when={at}
                      renderSegs={renderSegs}
                      onOpenTerm={(id, el) => openTerm(id, el)}
                    />
                  ))}
                </div>
              )}
              {writtenInTab.length > storyLimit && (
                <button
                  type="button"
                  onClick={() => setStoryLimit((n) => n + STORIES_STEP)}
                  className="mt-2 rounded-full border-2 border-ink px-5 py-2 font-head text-[14px] font-bold hover:bg-marker"
                >
                  Továbbiak <span className="font-semibold text-ink-soft">({writtenInTab.length - storyLimit})</span>
                </button>
              )}
            </section>
          )}

          {/* 2. LATEST: every other story as a headline row, newest first. */}
          <section aria-labelledby="friss" className={`pb-14 ${written.length > 0 ? "border-t-2 border-ink pt-8" : ""}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 id="friss" className="scroll-mt-20 font-head text-[34px] font-extrabold tracking-[-0.03em]">
                {written.length > 0 ? "Legújabb címek" : "Friss hírek"}
              </h2>
              <p className="font-head text-[13px] text-ink-soft">
                Frissítve <time dateTime={ref}>{at(ref)}</time>, félóránként
              </p>
            </div>
            <p className="mt-2 max-w-[62ch] font-text text-[17px] leading-snug text-ink-soft">
              A legújabb elöl, ahogy a források megírták; ezeket még nem írtuk ki. Ha valamit nem értesz bennük, jelöld ki.
            </p>
            <dl className="mt-4 grid max-w-[70ch] grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 font-head text-[13px] leading-snug">
              {[
                ["hu", `Magyar lapok (${groupNames("hu").length})`],
                ["eu", "Az EU intézményei"],
                ["world", "Nemzetközi lapok"],
              ].map(([g, label]) => (
                <div key={g} className="contents">
                  <dt className="font-semibold">{label}</dt>
                  <dd className="text-ink-soft">{groupNames(g).join(", ")}</dd>
                </div>
              ))}
            </dl>
            {failed.length > 0 && (
              <p className="mt-2 font-head text-[13px] text-ink-soft">
                Most nem érhető el: {failed.map(plainName).join(", ")}. A szaggatott cella ezt jelöli.
              </p>
            )}
            {rowsInTab.length === 0 ? (
              <p className="mt-6 font-text text-[17px] italic text-ink-soft">Ebben a rovatban most nincs több hír.</p>
            ) : (
              <ol className="mt-5">
                {rowsShown.map((s) => (
                  <StoryRow
                    key={s.id}
                    story={s}
                    outlets={outlets}
                    failed={failed}
                    outletName={plainName}
                    when={at}
                    label={tab === "Mind" ? s.category : undefined}
                    title={renderSegs(s.group === "hu" ? markTerms(s.title, explains) : [{ kind: "text", text: s.title }])}
                  />
                ))}
              </ol>
            )}
            {rowsInTab.length > rowLimit && (
              <button
                type="button"
                onClick={() => setRowLimit((n) => n + ROWS_STEP)}
                className="mt-4 rounded-full border-2 border-ink px-5 py-2 font-head text-[14px] font-bold hover:bg-marker"
              >
                Továbbiak <span className="font-semibold text-ink-soft">({rowsInTab.length - rowLimit})</span>
              </button>
            )}
          </section>

          {/* 3. OUR OWN: short reports from official sources with every key term explained. */}
          {newsShown.length > 0 && (
            <section aria-labelledby="elmagyarazva" className="border-t-2 border-ink pt-8">
              <h2 id="elmagyarazva" className="scroll-mt-20 font-head text-[34px] font-extrabold tracking-[-0.03em]">
                A hét hírei, ellenőrzött forrásból
              </h2>
              <p className="mb-8 mt-2 max-w-[62ch] font-text text-[17px] leading-snug text-ink-soft">
                Ezeket mi írtuk meg röviden, hivatalos forrásokból, és minden fontos fogalmat kézzel ellenőrzött magyarázattal
                láttunk el.
              </p>
              {newsShown.map((n, i) => (
                <article key={n.slug} id={n.slug} data-news={n.slug} className={`scroll-mt-20 ${i === 0 ? "pb-12" : "border-t border-ink/12 py-12"}`}>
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
          )}
        </div>

        {/* Desktop: sticky margin note. Mobile: bottom sheet. */}
        <aside
          aria-label="Magyarázat"
          className={`note-panel fixed inset-x-0 bottom-0 z-40 max-h-[78vh] lg:sticky lg:inset-auto lg:top-20 lg:z-auto lg:block lg:max-h-[calc(100vh-6rem)] lg:self-start ${
            sheetOpen ? "translate-y-0" : "translate-y-full lg:translate-y-0"
          }`}
        >
          <div ref={noteRef} className="note-paper max-h-[78vh] overflow-y-auto lg:max-h-[calc(100vh-6rem)]">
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
