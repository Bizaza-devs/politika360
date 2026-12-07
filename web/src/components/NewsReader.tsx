"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowRight, Highlighter } from "lucide-react";
import {
  aiExplains,
  aiTermId,
  exactExplain,
  markTerms,
  parseMarked,
  writeUp,
  type Category,
  type Explain,
  type Feed,
  type FeedStory,
  type NewsItem,
  type Segment,
  type StoryAi,
} from "@/lib/types";
import { ExplainNote, type LiveState, type NoteContext, type NoteState } from "./ExplainNote";
import { Coverage } from "./Coverage";
import { Ticker } from "./Ticker";
import { Joey } from "./Joey";
import { StoryArticle } from "./StoryArticle";
import { StoryRow } from "./StoryRow";
import { EXPLAIN_API, requestLive } from "@/lib/liveExplain";
import { lookupWikipedia, type WikiSummary } from "@/lib/wiki";

const tz = "Europe/Budapest";
const dateFmt = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", timeZone: tz });
const timeFmt = new Intl.DateTimeFormat("hu-HU", { hour: "2-digit", minute: "2-digit", timeZone: tz });
const dayFmt = new Intl.DateTimeFormat("hu-HU", { weekday: "long", timeZone: tz });
const HL = "p360";
const CATEGORIES: Category[] = ["Magyarország", "EU", "Világ"];
const ROWS_STEP = 10; // raw headlines shown at a time
const STORIES_STEP = 4; // written-out stories shown at a time
const MAX_LOOKUP = 160; // longest selection looked up as a word or phrase (the Worker's own limit)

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

/**
 * The hero: the written-out story most sources covered in the last 12 hours (Hungarian first, newest
 * wins a tie), so the first thing a reader sees can be read and explained. Without written stories,
 * the most-covered Hungarian headline.
 */
function pickLead(stories: FeedStory[], ref: string): FeedStory | undefined {
  const since = Date.parse(ref) - 12 * 3600e3;
  const best = (pool: FeedStory[]) =>
    [...pool].sort((a, b) => Number(b.group === "hu") - Number(a.group === "hu") || b.reports.length - a.reports.length || newestFirst(a, b))[0];
  const written = stories.filter((s) => writeUp(s));
  const recentWritten = written.filter((s) => Date.parse(s.latest) >= since);
  if (recentWritten.length) return best(recentWritten);
  if (written.length) return best(written);
  const recent = stories.filter((s) => s.group === "hu" && Date.parse(s.latest) >= since);
  return best(recent.length ? recent : stories.filter((s) => s.group === "hu")) ?? stories[0];
}

type Props = { news: NewsItem[]; explains: Record<string, Explain>; feed: Feed | null };

/** About 200 words a minute, rounded, at least one. */
const readMinutes = (ai: StoryAi) => Math.max(1, Math.round([ai.lede, ...ai.body].join(" ").split(/\s+/).filter(Boolean).length / 200));

export function NewsReader({ news, explains, feed }: Props) {
  const reduce = useReducedMotion();
  const [isNarrow, setIsNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setIsNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const [note, setNote] = useState<NoteState>({ kind: "empty" });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pending, setPending] = useState<{ x: number; y: number; text: string; range: Range } | null>(null);
  const [tab, setTab] = useState<Tab>("Mind");
  const [rowLimit, setRowLimit] = useState(ROWS_STEP);
  const [storyLimit, setStoryLimit] = useState(STORIES_STEP);
  const liveSeq = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);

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
  const more = written.filter((s) => s.id !== lead?.id).slice(0, 3);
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
        if (!sel || sel.rangeCount === 0 || text.length < 2 || text.length > 2000) return setPending(null);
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

  const storyContext = useCallback(
    (story: FeedStory | undefined, newsItem: NewsItem | undefined, para?: number): NoteContext | undefined => {
      const ai = story ? writeUp(story) : null;
      if (story && ai) {
        return {
          title: ai.headline,
          note: para != null ? ai.notes[para] || undefined : undefined,
          why: ai.why,
          sources: story.reports.map((r) => ({ publisher: plainName(r.outlet), url: r.url })),
        };
      }
      if (newsItem) return { title: newsItem.headline, sources: [{ publisher: newsItem.source.publisher, url: newsItem.source.url }] };
      if (story) return { title: story.title, sources: story.reports.map((r) => ({ publisher: plainName(r.outlet), url: r.url })) };
      return undefined;
    },
    [plainName],
  );

  /** "Mit jelent ez itt?": what a written-out paragraph means and why it matters (pre-written by the pipeline). */
  const showParagraph = useCallback(
    (storyId: string, para: number, text?: string) => {
      const story = stories.find((s) => s.id === storyId);
      const ai = story ? writeUp(story) : null;
      if (!story || !ai) return;
      liveSeq.current++;
      clearActive();
      const context = storyContext(story, undefined, para)!;
      const suggestions = ai.terms.map((_, n) => aiMap[aiTermId(story.id, n)]).filter(Boolean);
      show({ kind: "context", text: text ?? ai.body[para] ?? ai.lede, context, suggestions });
    },
    [stories, storyContext, aiMap, show],
  );

  /**
   * Explains a selection, like following a link on Wikipedia:
   * 1. a whole written-out paragraph -> its pre-written note ("Mit jelent ez itt?");
   * 2. a checked or pipeline explanation whose term matches the selection exactly -> that explanation;
   * 3. otherwise the selected text itself: its Wikipedia article (hu, then en) plus, when the live
   *    explainer is configured, what it means in this story ("Ebben a hírben", AI-labelled).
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
    const paraEl = el?.closest<HTMLElement>("[data-para]");
    const context = storyContext(story, newsItem);

    clearActive();
    paint(range);
    window.getSelection()?.removeAllRanges();
    setPending(null);

    // 1. The whole paragraph (or nearly): the paragraph's note.
    const paraText = paraEl?.innerText.trim() ?? "";
    if (story && ai && paraEl && paraText && text.length >= paraText.length * 0.8) {
      return showParagraph(story.id, Number(paraEl.dataset.para), text);
    }

    // Longer than a phrase: a sentence or more of a written paragraph gets the paragraph's note; elsewhere, ask for less.
    if (text.length > MAX_LOOKUP) {
      if (story && ai && paraEl) return showParagraph(story.id, Number(paraEl.dataset.para), text);
      return show({ kind: "unknown", text, suggestions: [], reason: "Ez hosszú kijelölés. Jelölj ki rövidebb részt: egy szót, egy nevet vagy egy kifejezést, és elmagyarázom." });
    }

    // 2. An exact match with a pre-written explanation (checked ones first).
    const scope = storyEl ?? el?.closest("article, li, section");
    const marks = scope ? Array.from(scope.querySelectorAll<HTMLElement>("[data-term]")) : [];
    const touched = marks.filter((t) => range.intersectsNode(t));
    const storyTerms = story && ai ? ai.terms.map((_, n) => aiMap[aiTermId(story.id, n)]).filter(Boolean) : [];
    const byId = (list: Explain[]) => Object.fromEntries(list.map((t) => [t.id, t]));
    const touchedExplains = touched.map((t) => allExplains[t.dataset.term!]).filter(Boolean);
    const hit =
      exactExplain(text, byId(touchedExplains)) ||
      exactExplain(text, explains) ||
      exactExplain(text, byId(storyTerms)) ||
      (!story ? exactExplain(text, aiMap) : null);
    if (hit) return show({ kind: "explain", explain: hit, context });

    // 3. Look the selected text up. Terms it touches are offered alongside, never instead.
    const near = Array.from(new Set([...touched, ...marks].map((t) => t.dataset.term!)))
      .map((id) => allExplains[id])
      .filter(Boolean)
      .slice(0, 6);
    const around = el?.closest<HTMLElement>("[data-para], p, h1, h3, h4");
    const paragraph = ai ? (around?.innerText ?? ai.lede) : newsItem ? (around?.innerText ?? newsItem.lede) : "";
    lookup(text, context, near, {
      text,
      storyId: story?.id ?? newsItem?.slug,
      title: context?.title ?? "",
      paragraph,
      outlets: story ? story.reports.map((r) => plainName(r.outlet)).join(", ") : (newsItem?.source.publisher ?? ""),
      date: story ? story.latest.slice(0, 10) : (newsItem?.date ?? ""),
    });
  };

  /** Wikipedia and the live explainer in parallel; the note fills in as each answers. */
  const lookup = (text: string, context: NoteContext | undefined, related: Explain[], liveInput: Parameters<typeof requestLive>[0]) => {
    const seq = ++liveSeq.current;
    let wiki: WikiSummary | null | "loading" = "loading";
    let live: LiveState = EXPLAIN_API ? "loading" : "off";
    let liveMessage = "";
    show({ kind: "thinking", text });
    window.dispatchEvent(new CustomEvent("p360:thinking", { detail: true }));
    const update = () => {
      if (seq !== liveSeq.current) return; // a newer selection (or closing) replaced this one
      const done = wiki !== "loading" && live !== "loading";
      if (done) window.dispatchEvent(new CustomEvent("p360:thinking", { detail: false }));
      if (wiki === "loading") return; // Wikipedia usually answers first; keep thinking until it does
      if (wiki || typeof live === "object") return setNote({ kind: "lookup", text, wiki, live, context, related });
      if (done) setNote({ kind: "unknown", text, suggestions: related, reason: liveMessage || undefined });
    };
    lookupWikipedia(text).then((w) => {
      wiki = w;
      update();
    });
    if (EXPLAIN_API) {
      requestLive(liveInput).then((r) => {
        live = r.ok ? r.data : "failed";
        if (!r.ok) liveMessage = r.message;
        update();
      });
    }
  };

  const close = () => {
    liveSeq.current++; // ignore a live answer that arrives after closing
    setSheetOpen(false);
    setNote({ kind: "empty" });
    paint(null);
    clearActive();
  };

  /** Scrolls to a written-out story, first making sure the list shows it. */
  const goToStory = (id: string) => {
    const i = written.findIndex((s) => s.id === id);
    setTab("Mind");
    if (i >= 0) setStoryLimit((n) => Math.max(n, i + 1));
    window.setTimeout(() => {
      const el = document.getElementById(id);
      el?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      history.replaceState(null, "", `#${id}`);
    }, 30);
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
      {/* INTRO: what the site does in one line, Joey, and what today's page is built from. */}
      <section aria-label="Bemutatkozás" className="hero-night relative overflow-hidden text-white">
        <div className="relative mx-auto grid max-w-[1240px] items-center gap-x-8 gap-y-5 px-5 py-7 sm:py-9 lg:grid-cols-[minmax(0,1fr)_auto]">
          <div className="flex min-w-0 items-center gap-4 sm:gap-6">
            <Joey state="idle" size={isNarrow ? 64 : 96} followPointer label="Joey integet" className="shrink-0" />
            <div className="min-w-0">
              <motion.p
                initial={reduce ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="max-w-[30ch] font-head text-[21px] font-extrabold leading-[1.15] tracking-[-0.02em] sm:text-[30px]"
              >
                Szia, Joey vagyok! Ha valamit nem értesz egy hírben, jelöld ki, és elmagyarázom.
              </motion.p>
              <ol className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-head text-[13px] text-white/75 sm:text-[14px]">
                {["Olvasd a hírt", "Jelöld ki, amit nem értesz", "Megkapod röviden, forrással"].map((t, i) => (
                  <li key={t} className="flex items-center gap-1.5">
                    <span className="grid h-5 w-5 place-items-center rounded-full border border-white/40 text-[11px] font-bold" aria-hidden>
                      {i + 1}
                    </span>
                    {t}
                  </li>
                ))}
              </ol>
            </div>
          </div>
          {/* What the page is built from, in plain words. */}
          <dl className="grid gap-y-1 border-white/15 font-head text-[13px] max-lg:border-t max-lg:pt-4 lg:border-l lg:pl-8">
            <div className="flex gap-2">
              <dt className="text-white/55">Források:</dt>
              <dd className="text-white/90">
                {groupNames("hu").length} magyar lap, {groupNames("eu").length} uniós intézmény, {groupNames("world").length} nemzetközi lap
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-white/55">Frissítve:</dt>
              <dd className="text-white/90">
                <time dateTime={ref}>{at(ref)}</time>, félóránként
              </dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-white/55">Ma kiírva:</dt>
              <dd className="text-white/90">
                {written.length} hír, {Object.keys(aiMap).length} fogalom elmagyarázva
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* FRONT PAGE: the lead story big, the next written-out stories beside it. */}
      {lead && (
        <section aria-label="Kiemelt hírek" className="border-b-2 border-ink">
          <div className="mx-auto grid max-w-[1240px] gap-8 px-5 py-8 sm:py-10 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-12">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-head text-[13px] text-ink-soft">
                <span className="font-semibold uppercase tracking-[0.08em] text-ink">Most erről írnak a legtöbben</span>
                <span aria-hidden>/</span>
                <span>
                  {leadAi?.category ?? lead.category}, {at(lead.latest)}
                </span>
                {leadAi && (
                  <>
                    <span aria-hidden>/</span>
                    <span>{readMinutes(leadAi)} perc olvasás</span>
                  </>
                )}
              </p>
              {/* data-story covers the headline and lede, so selections there get the story as context. */}
              <div data-story={lead.id}>
              <motion.h1
                initial={reduce ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08, type: "spring", stiffness: 140, damping: 22 }}
                className="mt-3 max-w-[22ch] font-head text-[30px] font-extrabold leading-[1.06] tracking-[-0.035em] [overflow-wrap:break-word] sm:text-[44px] lg:text-[54px]"
              >
                {leadAi ? leadAi.headline : renderSegs(markTerms(lead.title, explains))}
              </motion.h1>
              {leadAi ? (
                <p className="mt-4 max-w-[56ch] font-text text-[18px] leading-[1.5] sm:text-[21px]">{leadAi.lede}</p>
              ) : (
                <p className="mt-3 font-head text-[14px] text-ink-soft">{plainName(lead.reports[0].outlet)} címe.</p>
              )}
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 font-head text-[14px] text-ink-soft">
                <Coverage outlets={outlets.filter((o) => o.group === lead.group)} reported={lead.reports.map((r) => r.outlet)} failed={failed} />
                <span>
                  {lead.reports.slice(0, 5).map((r, k) => (
                    <span key={r.url}>
                      {k > 0 && ", "}
                      <a href={r.url} target="_blank" rel="noopener" title={r.title} className="font-semibold text-ink underline underline-offset-[3px] hover:bg-marker">
                        {plainName(r.outlet)}
                      </a>
                    </span>
                  ))}
                  {lead.reports.length > 5 && <span> és még {lead.reports.length - 5}</span>}
                </span>
              </div>
              <div className="mt-7 flex flex-wrap gap-3">
                {leadAi && (
                  <a
                    href={`#${lead.id}`}
                    onClick={(ev) => {
                      ev.preventDefault();
                      goToStory(lead.id);
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 font-head text-[15px] font-bold text-paper hover:bg-ink/85"
                  >
                    Olvasd el, elmagyarázva <ArrowRight className="h-4 w-4" aria-hidden />
                  </a>
                )}
                <a
                  href={written.length ? "#kiirva" : "#friss"}
                  className="inline-flex items-center gap-2 rounded-full border-2 border-ink px-5 py-2 font-head text-[15px] font-bold text-ink hover:bg-mist"
                >
                  Az összes friss hír <ArrowDown className="h-4 w-4" aria-hidden />
                </a>
              </div>
            </div>

            {more.length > 0 && (
              <aside aria-labelledby="szinten" className="min-w-0 lg:border-l-2 lg:border-ink lg:pl-10">
                <h2 id="szinten" className="font-head text-[13px] font-semibold uppercase tracking-[0.08em]">
                  Szintén kiírva és elmagyarázva
                </h2>
                <ul className="mt-2 divide-y divide-ink/15">
                  {more.map((s) => {
                    const ai = writeUp(s)!;
                    return (
                      <li key={s.id}>
                        <a
                          href={`#${s.id}`}
                          onClick={(ev) => {
                            ev.preventDefault();
                            goToStory(s.id);
                          }}
                          className="group block py-4"
                        >
                          <span className="block font-head text-[12px] text-ink-soft">
                            {ai.category}, {at(s.latest)} / {readMinutes(ai)} perc
                          </span>
                          <span className="mt-1 block font-head text-[19px] font-bold leading-[1.2] tracking-[-0.015em] underline decoration-transparent underline-offset-[3px] group-hover:decoration-ink">
                            {ai.headline}
                          </span>
                          <span className="mt-1.5 line-clamp-2 block font-text text-[15px] leading-snug text-ink-soft">{ai.lede}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </aside>
            )}
          </div>
        </section>
      )}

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
                      onParagraph={(i) => showParagraph(s.id, i)}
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
