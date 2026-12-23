"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Highlighter, Map as MapIcon } from "lucide-react";
import {
  aiExplains,
  aiTermId,
  exactExplain,
  markAiTerms,
  markTerms,
  parseMarked,
  writeUp,
  type Category,
  type Explain,
  type Feed,
  type FeedStory,
  type NewsItem,
  type Segment,
} from "@/lib/types";
import { ExplainNote, type LiveState, type NoteContext, type NoteState } from "./ExplainNote";
import { Coverage } from "./Coverage";
import type { JoeyState } from "./Joey";
import { Joey3D } from "./Joey3D";
import { StoryCard } from "./StoryCard";
import { StoryPage } from "./StoryPage";
import Link from "next/link";
import { CountryPicker } from "./countries/CountryPicker";
import { StoryRow } from "./StoryRow";
import { EXPLAIN_API, requestLive } from "@/lib/liveExplain";
import { lookupWikipedia, type WikiSummary } from "@/lib/wiki";
import { forYou, pickTop } from "@/lib/personalize";
import { getPrefs, hasPrefs, PREFS_EVENT, emptyPrefs, type Prefs } from "@/lib/prefs";
import { asset } from "@/lib/asset";
import type { RelatedStory } from "@/lib/related";
import { overlap, withoutRepeats } from "@/lib/slim";
import { DailyBrief, dailyIsFresh } from "./DailyBrief";

const tz = "Europe/Budapest";
const dateFmt = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", timeZone: tz });
const timeFmt = new Intl.DateTimeFormat("hu-HU", { hour: "2-digit", minute: "2-digit", timeZone: tz });
const dayFmt = new Intl.DateTimeFormat("hu-HU", { weekday: "long", timeZone: tz });
const HL = "p360";
const CATEGORIES: Category[] = ["Magyarország", "EU", "Világ"];
const ROWS_STEP = 10; // raw headlines shown at a time
const STORIES_STEP = 6; // written-out stories shown at a time
const NEWS_STEP = 2; // hand-written items shown at a time
const MAX_LOOKUP = 160; // longest selection looked up as a word or phrase (the Worker's own limit)

type Tab = "Mind" | Category;

const longDay = new Intl.DateTimeFormat("hu-HU", { weekday: "long", month: "long", day: "numeric", timeZone: tz });

/** A lede that only repeats the headline is not worth showing twice. */
const saysTheSame = (headline: string, lede: string) => lede.length < 140 && overlap(headline, lede) >= 0.8;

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

type Props = {
  news: NewsItem[];
  explains: Record<string, Explain>;
  feed: Feed | null;
  /** Set on a story's own page (/hir/<id>/): shows that story in full instead of the front page. */
  storyId?: string;
  /** For the "news from one country" menu on the front page. */
  countries?: { name: string; slug: string }[];
  /** On a story page: other stories on the same subject. */
  related?: RelatedStory[];
};

export function NewsReader({ news, explains: given, feed, storyId, countries = [], related = [] }: Props) {
  // Story pages arrive with only the explanations they refer to; the rest are fetched once the page is shown.
  const [loaded, setLoaded] = useState<Record<string, Explain> | null>(null);
  useEffect(() => {
    if (!storyId) return;
    const ctrl = new AbortController();
    fetch(asset("/data/explains.json"), { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setLoaded(j))
      .catch(() => {}); // Offline: selections still go to Wikipedia and the live explainer.
    return () => ctrl.abort();
  }, [storyId]);
  const explains = useMemo(() => (loaded ? { ...loaded, ...given } : given), [loaded, given]);
  const [isNarrow, setIsNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setIsNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  const [note, setNote] = useState<NoteState>({ kind: "empty" });
  const [hoverStory, setHoverStory] = useState(false);
  const [cheer, setCheer] = useState(false);
  // Joey reacts: thinks while an answer loads, hops once when an explanation opens.
  const waiting = note.kind === "thinking" || (note.kind === "lookup" && note.live === "loading");
  useEffect(() => {
    if (note.kind === "empty" || note.kind === "thinking" || note.kind === "unknown") return;
    const on = window.setTimeout(() => setCheer(true), 0);
    const off = window.setTimeout(() => setCheer(false), 1400);
    return () => {
      window.clearTimeout(on);
      window.clearTimeout(off);
    };
  }, [note]);
  const heroMood: JoeyState = waiting ? "thinking" : cheer ? "happy" : note.kind === "unknown" ? "curious" : hoverStory ? "curious" : "idle";
  const [sheetOpen, setSheetOpen] = useState(false);
  const [pending, setPending] = useState<{ x: number; y: number; text: string; range: Range } | null>(null);
  const [tab, setTab] = useState<Tab>("Mind");
  const [rowLimit, setRowLimit] = useState(ROWS_STEP);
  const [storyLimit, setStoryLimit] = useState(STORIES_STEP);
  const [newsLimit, setNewsLimit] = useState(NEWS_STEP);
  const liveSeq = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);

  const ref = feed?.generatedAt ?? new Date().toISOString();
  const at = (iso: string) => when(iso, ref);
  const outlets = useMemo(() => feed?.outlets ?? [], [feed]);
  const failed = useMemo(() => (feed?.failed ?? []).map((f) => f.id), [feed]);
  const outletName = useCallback((id: string) => outlets.find((o) => o.id === id)?.name ?? id, [outlets]);
  const plainName = useCallback((id: string) => outletName(id).replace(/­/g, ""), [outletName]);
  const stories = useMemo(() => (storyId ? (feed?.stories ?? []) : withoutRepeats(feed?.stories ?? [])), [feed, storyId]);
  const page = storyId ? stories.find((s) => s.id === storyId) : undefined;
  const pageAi = page ? writeUp(page) : null;
  // The reader's preferences live in this browser (and their account): read after mount, so the static page and
  // the first render match; "Neked" appears once they are known.
  const [prefs, setPrefsState] = useState<Prefs>(emptyPrefs);
  useEffect(() => {
    const sync = () => setPrefsState(getPrefs());
    sync();
    window.addEventListener(PREFS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PREFS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const mine = useMemo(() => (pageAi ? [] : forYou(stories, prefs, (id) => outletName(id).replace(/­/g, ""))), [stories, prefs, pageAi, outletName]);
  const mineIds = useMemo(() => new Set(mine.map((m) => m.story.id)), [mine]);
  const written = useMemo(() => stories.filter((s) => writeUp(s) && !mineIds.has(s.id)).sort(newestFirst), [stories, mineIds]);
  const headlines = useMemo(() => stories.filter((s) => !writeUp(s) && !mineIds.has(s.id)).sort(newestFirst), [stories, mineIds]);
  const inTab = (c: Category) => tab === "Mind" || c === tab;
  // Today's top five: written-out stories from the last day, Hungarian and EU first (see pickTop).
  const top = useMemo(() => pickTop(stories, ref, 5), [stories, ref]);
  const topIds = useMemo(() => new Set(top.map((s) => s.id)), [top]);
  // The lead stories are right above: the unfiltered list leaves them out (unless too few would remain), a chosen
  // category shows everything in it.
  const writtenInTab = written.filter((s) => (tab === "Mind" ? !topIds.has(s.id) || written.length - top.length < STORIES_STEP : writeUp(s)!.category === tab));
  const writtenShown = writtenInTab.slice(0, storyLimit);
  const rowsInTab = headlines.filter((s) => inTab(s.category));
  const rowsShown = rowsInTab.slice(0, rowLimit);
  const newsInTab = news.filter((n) => inTab(n.category));
  const newsShown = newsInTab.slice(0, newsLimit);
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

  // A link to a hand-written item (/#<slug>) opens the ones that are folded away.
  useEffect(() => {
    if (storyId || !news.some((n) => n.slug === window.location.hash.slice(1))) return;
    const t = window.setTimeout(() => {
      setNewsLimit(news.length);
      // After the folded items are drawn, not in the same frame.
      window.setTimeout(() => document.getElementById(window.location.hash.slice(1))?.scrollIntoView(), 120);
    }, 0);
    return () => window.clearTimeout(t);
  }, [news, storyId]);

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
          note: para != null ? ai.notes?.[para]?.trim() || undefined : undefined,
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

  const openPrefs = () => window.dispatchEvent(new CustomEvent("p360:open-account", { detail: "prefs" }));

  const openNews = (slug: string) => {
    setSheetOpen(false);
    if (storyId) return window.location.assign(asset(`/#${slug}`)); // the item is on the front page
    setTab("Mind");
    setNewsLimit(news.length);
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
      {!pageAi && (
      <>
      {/* The front page as a marked-up sheet: the lead story with its terms highlighted in place, the next two under
          it, and the whole day in a few lines beside it. */}
      <div className="border-b-2 border-ink">
        <div className="mx-auto grid max-w-[1240px] px-5 lg:grid-cols-[minmax(0,1fr)_372px] lg:gap-x-12">
          <section aria-label="Mai kiemelések" className="min-w-0 pb-9 pt-6 lg:pb-12">
            <div className="flex items-center justify-between gap-4 border-b-2 border-ink pb-4">
              <div>
                <h1 className="font-head text-[27px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[34px]">Ma ennyit érdemes tudni.</h1>
                <p className="mt-1 font-head text-[13.5px] text-ink-soft">
                  <span className="inline-block first-letter:uppercase">{longDay.format(new Date(ref))}</span>, frissítve <time dateTime={ref}>{timeFmt.format(new Date(ref))}</time>
                </p>
              </div>
              <div className="flex items-center gap-3">
                <p className="hidden max-w-[24ch] text-right font-text text-[16px] leading-snug md:block">
                  Nem értesz valamit? <span className="hero-mark">Jelöld ki</span>, és elmagyarázom.
                </p>
                <Joey3D state={heroMood} fallbackSize={isNarrow ? 60 : 76} label="Joey, a Politika360 kabalája" className="joey-disc h-[72px] w-[72px] shrink-0 rounded-full bg-mist sm:h-[92px] sm:w-[92px]" />
              </div>
            </div>
            <ol className="grid sm:grid-cols-2 sm:gap-x-10">
              {top.map((s, i) => {
                const ai = writeUp(s);
                const first = i === 0;
                return (
                  <li
                    key={s.id}
                    onMouseEnter={() => setHoverStory(true)}
                    onMouseLeave={() => setHoverStory(false)}
                    className={first ? "pb-8 pt-7 sm:col-span-2" : "border-t border-ink/25 pb-6 pt-5"}
                  >
                    <div className="min-w-0" data-story={s.id}>
                      <h2 className={`font-head font-extrabold ${first ? "text-[36px] leading-[1.02] tracking-[-0.04em] sm:text-[56px] lg:text-[64px]" : "text-[22px] leading-[1.14] tracking-[-0.025em] sm:text-[25px]"}`}>
                        {ai ? (
                          <Link href={`/hir/${s.id}/`} className="decoration-[3px] underline-offset-[6px] hover:underline">
                            {ai.headline}
                          </Link>
                        ) : (
                          renderSegs(markTerms(s.title, explains))
                        )}
                      </h2>
                      {ai && !saysTheSame(ai.headline, ai.lede) && (
                        <p className={`font-text ${first ? "mt-4 max-w-[58ch] text-[20px] leading-[1.45] sm:text-[23px]" : "mt-2 line-clamp-3 text-[17px] leading-[1.45]"}`}>
                          {first ? renderSegs(markAiTerms(ai.lede, s.id, ai.terms, new Set())) : ai.lede}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-head text-[13px] text-ink-soft">
                        <span className="font-semibold text-ink">{ai?.category ?? s.category}</span>
                        <span>{at(s.latest)}</span>
                        <Coverage outlets={outlets.filter((o) => o.group === s.group)} reported={s.reports.map((r) => r.outlet)} failed={failed} />
                      </div>
                      {ai && ai.terms.length > 0 && (
                        <p className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1.5 font-head text-[14px]">
                          <span className="text-ink-soft">Benne:</span>
                          {ai.terms.slice(0, first ? 4 : 2).map((t, n) => (
                            <button key={t.term} type="button" className="term-mark font-semibold" onClick={(ev) => openTerm(aiTermId(s.id, n), ev.currentTarget)}>
                              {t.term}
                            </button>
                          ))}
                        </p>
                      )}
                      {first && ai && (
                        <Link href={`/hir/${s.id}/`} className="mt-5 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-head text-[15px] font-bold text-paper hover:bg-ink/85">
                          Olvasd el, elmagyarázva
                        </Link>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
          {dailyIsFresh(feed?.daily, ref) && <DailyBrief daily={feed!.daily!} stories={stories} />}
        </div>
      </div>

      {/* FOR YOU: stories matching the reader's outlets, authors, categories and topics; a prompt when none are set. */}
      <section aria-labelledby="neked" data-section="neked" className="border-b-2 border-ink">
        <div className={`mx-auto max-w-[1240px] px-5 ${mine.length ? "py-8" : "py-4"}`}>
          {mine.length > 0 ? (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h2 id="neked" className="font-head text-[30px] font-extrabold tracking-[-0.03em] sm:text-[34px]">
                  Neked
                </h2>
                <button type="button" onClick={openPrefs} className="font-head text-[13px] font-semibold underline underline-offset-[3px] hover:bg-marker">
                  Mi érdekel? Beállítás
                </button>
              </div>
              <p className="mt-1 max-w-[62ch] font-text text-[16px] leading-snug text-ink-soft">
                Az általad választott lapok, szerzők, rovatok és témák hírei, a legtöbb egyezés elöl.
              </p>
              <ol className="mt-3">
                {mine.map(({ story: s, reasons }) => {
                  const ai = writeUp(s);
                  return (
                    <li key={s.id} id={s.id} data-story={s.id} data-foryou={s.id} className="scroll-mt-24 border-t border-ink/12 py-4 first:border-t-0">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-head text-[12.5px] text-ink-soft">
                        <span className="font-semibold text-ink">{ai?.category ?? s.category}</span>
                        <span aria-hidden>/</span>
                        <time dateTime={s.latest}>{at(s.latest)}</time>
                        <span aria-hidden>/</span>
                        <span>Mert érdekel: {reasons.join(", ")}</span>
                      </p>
                      <h3 className="mt-1 font-head text-[20px] font-extrabold leading-[1.2] tracking-[-0.015em] sm:text-[22px]">
                        {ai ? (
                          <Link href={`/hir/${s.id}/`} className="underline decoration-transparent decoration-2 underline-offset-[4px] hover:decoration-ink">
                            {ai.headline}
                          </Link>
                        ) : (
                          <a href={s.reports[0].url} target="_blank" rel="noopener" className="underline decoration-transparent decoration-2 underline-offset-[4px] hover:decoration-ink">
                            {s.title}
                          </a>
                        )}
                      </h3>
                      <div className="mt-1.5">
                        <Coverage outlets={outlets.filter((o) => o.group === s.group)} reported={s.reports.map((r) => r.outlet)} failed={failed} />
                      </div>
                    </li>
                  );
                })}
              </ol>
            </>
          ) : (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-2 font-head text-[15px]">
              <span id="neked" className="font-extrabold">
                Neked
              </span>
              <span className="text-ink-soft">
                {hasPrefs(prefs) ? "Most nincs a beállításaidnak megfelelő hír." : "Válaszd ki, mely lapok, szerzők és témák érdekelnek, és ezek hírei kerülnek előre."}
              </span>
              <button type="button" onClick={openPrefs} className="rounded-full border-2 border-ink px-4 py-1 font-bold hover:bg-marker">
                {hasPrefs(prefs) ? "Beállítások" : "Beállítom"}
              </button>
            </p>
          )}
        </div>
      </section>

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
                setNewsLimit(NEWS_STEP);
              }}
              className={`shrink-0 rounded-full px-4 py-1.5 font-head text-[14px] font-bold ${
                tab === t ? "bg-ink text-paper" : "text-ink hover:bg-mist"
              }`}
            >
              {t} <span className={`ml-1 font-semibold tabular-nums ${tab === t ? "text-paper/70" : "text-ink-soft"}`}>{count(t)}</span>
            </button>
          ))}
          {countries.length > 0 && <CountryPicker countries={countries} className="ml-2" />}
          {/* A quiet way into the EU map, right after the EU tab. */}
          <Link
            href="/eu/"
            data-eu-map-link
            className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 font-head text-[13.5px] font-semibold text-ink-soft underline underline-offset-[3px] hover:bg-mist hover:text-ink"
          >
            <MapIcon className="h-4 w-4" aria-hidden /> EU-térkép
          </Link>
        </div>
      </nav>
      </>
      )}

      <div className={`mx-auto max-w-[1240px] px-5 pt-10 ${pageAi ? "grid gap-x-14 lg:grid-cols-[minmax(0,1fr)_380px]" : ""}`}>
        <div className={pageAi ? "min-w-0" : "grid min-w-0 gap-x-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]"}>
          {page && pageAi ? (
            <StoryPage
              story={page}
              ai={pageAi}
              outlets={outlets}
              failed={failed}
              outletName={plainName}
              when={at}
              renderSegs={renderSegs}
              onOpenTerm={(id, el) => openTerm(id, el)}
              onParagraph={(i) => showParagraph(page.id, i)}
              mood={heroMood}
              narrow={isNarrow}
              related={related}
            />
          ) : (
          <>
          {/* 1. WRITTEN OUT: stories the pipeline wrote up from several sources, newest first. */}
          {written.length > 0 && (
            <section aria-labelledby="kiirva" className="pb-12">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h2 id="kiirva" className="scroll-mt-20 font-head text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[34px]">
                  Friss hírek, elmagyarázva
                </h2>
                <p className="font-head text-[13px] text-ink-soft">
                  Frissítve: <time dateTime={ref}>{at(ref)}</time>
                </p>
              </div>
              <p className="mt-2 max-w-[62ch] font-text text-[17px] leading-snug text-ink-soft">
                Az AI írta több lap alapján, és minden mondatot összevetettünk a forrásokkal.{" "}
                <Link href="/hogyan-dolgozunk/" className="underline underline-offset-[3px] hover:bg-marker">
                  Hogyan dolgozunk
                </Link>
              </p>
              {writtenShown.length === 0 ? (
                <p className="mt-6 font-text text-[17px] italic text-ink-soft">Ebben a rovatban most nincs kiírt hír.</p>
              ) : (
                <div className="mt-4">
                  {writtenShown.map((s) => (
                    <StoryCard key={s.id} story={s} ai={writeUp(s)!} outlets={outlets} failed={failed} when={at} />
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
          <section aria-labelledby="friss" className={`pb-14 ${written.length > 0 ? "border-t-2 border-ink pt-8 lg:border-t-0 lg:pt-0" : "lg:col-span-2"}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 id="friss" className="scroll-mt-20 font-head text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[34px]">
                {written.length > 0 ? "Legújabb címek" : "Friss hírek"}
              </h2>
              <p className="font-head text-[13px] text-ink-soft">
                Frissítve: <time dateTime={ref}>{at(ref)}</time>
              </p>
            </div>
            <p className="mt-2 max-w-[62ch] font-text text-[17px] leading-snug text-ink-soft">
              Ahogy a lapok megírták. Ha valamit nem értesz bennük, jelöld ki.
            </p>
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
            <details className="mt-6 border-t border-ink/12 pt-4 font-head text-[13px]">
              <summary className="cursor-pointer font-semibold">Honnan jönnek a címek?</summary>
              <dl className="mt-3 grid max-w-[70ch] grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 font-head text-[13px] leading-snug">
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
            </details>
          </section>

          {/* 3. OUR OWN: short reports from official sources with every key term explained. */}
          {newsShown.length > 0 && (
            <section aria-labelledby="elmagyarazva" className="border-t-2 border-ink pb-10 pt-8 lg:col-span-2">
              <h2 id="elmagyarazva" className="scroll-mt-20 font-head text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[34px]">
                Kézzel írt hírek, hivatalos forrásból
              </h2>
              <p className="mb-8 mt-2 max-w-[62ch] font-text text-[17px] leading-snug text-ink-soft">
                Nem mai hírek: azokat az ügyeket írtuk meg bennük, amelyekre később is vissza lehet lapozni. Minden fontos
                fogalomhoz kézzel ellenőrzött magyarázat tartozik.
              </p>
              <div className="grid gap-x-14 lg:grid-cols-2">
              {newsShown.map((n) => (
                <article key={n.slug} id={n.slug} data-news={n.slug} className="scroll-mt-20 border-t border-ink/20 py-8">
                  <p className="font-head text-[13px] text-ink-soft">
                    <span className="font-semibold text-ink">{n.category}</span>
                    <span className="mx-2" aria-hidden>
                      /
                    </span>
                    <time dateTime={n.date}>{dateFmt.format(new Date(`${n.date}T12:00:00Z`))}</time>
                  </p>
                  <h3 className="mt-2 font-head text-[25px] font-extrabold leading-[1.12] tracking-[-0.025em] sm:text-[28px]">{n.headline}</h3>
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
              </div>
              {newsInTab.length > newsLimit && (
                <button type="button" onClick={() => setNewsLimit(newsInTab.length)} className="rounded-full border-2 border-ink px-5 py-2 font-head text-[14px] font-bold hover:bg-marker">
                  Mind mutatása <span className="font-semibold text-ink-soft">({newsInTab.length - newsLimit})</span>
                </button>
              )}
            </section>
          )}
          </>
          )}
        </div>

        {/* Story page: a sticky margin note. Front page: a card at the bottom right. Phones: a bottom sheet. */}
        <aside
          aria-label="Magyarázat"
          className={`note-panel fixed inset-x-0 bottom-0 z-40 max-h-[78vh] ${
            pageAi
              ? `lg:sticky lg:inset-auto lg:top-20 lg:z-auto lg:block lg:max-h-[calc(100vh-6rem)] lg:self-start ${sheetOpen ? "translate-y-0" : "translate-y-full lg:translate-y-0"}`
              : `note-float lg:left-auto lg:right-6 lg:bottom-6 lg:w-[400px] ${sheetOpen ? "translate-y-0" : "translate-y-[110%]"}`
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
