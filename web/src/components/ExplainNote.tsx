"use client";

import { useEffect, useId, useState } from "react";
import { ReportError } from "./ReportError";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Bookmark, BookmarkCheck, Send, Sparkles, X } from "lucide-react";
import { topicFor, type TopicLink } from "@/lib/topicLinks";
import type { Explain, NewsItem } from "@/lib/types";
import type { LiveExplanation, LiveKind } from "@/lib/liveExplain";
import type { WikiSummary } from "@/lib/wiki";
import { Diagram } from "./Diagram";
import Link from "next/link";
import { personByWikiTitle } from "@/lib/people";
import { Joey } from "./Joey";
import { isSaved, SAVED_EVENT, toggleSaved } from "@/lib/saved";

/** Where a selection was made: the story or news item around it, used to explain it in context. */
export type NoteContext = {
  title: string;
  /** What the selected paragraph means and why it matters (written-out stories). */
  note?: string;
  why?: string;
  sources: { publisher: string; url: string }[];
};

export type NoteState =
  | { kind: "empty" }
  | { kind: "thinking"; text: string }
  | { kind: "explain"; explain: Explain; context?: NoteContext }
  | { kind: "context"; text: string; context: NoteContext; suggestions: Explain[] }
  | { kind: "lookup"; text: string; wiki: WikiSummary | null; live: LiveState; context?: NoteContext; related: Explain[] }
  | { kind: "unknown"; text: string; suggestions: Explain[]; reason?: string };

/** The live explainer's part of a lookup: still loading, not configured ("off"), failed, or its answer. */
export type LiveState = "loading" | "off" | "failed" | LiveExplanation;

type Props = {
  state: NoteState;
  news: NewsItem[];
  onOpenTerm: (id: string) => void;
  onOpenNews: (slug: string) => void;
  onClose: () => void;
};

const quote = (t: string) => `„${t.length > 60 ? t.slice(0, 57) + "…" : t}”`;

/** The current page's path without the GitHub Pages base path, for the error report link. */
const here = () => (typeof window === "undefined" ? "/" : window.location.pathname.replace(/^\/politika360/, "") || "/");

export function ExplainNote({ state, news, onOpenTerm, onOpenNews, onClose }: Props) {
  if (state.kind === "empty") {
    return (
      <div className="flex items-start gap-3 px-6 py-7">
        <Joey state="idle" size={64} settleAfterMs={4000} />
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
          <Joey state="thinking" size={72} />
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
          <Joey state="curious" size={72} className="-mt-1 shrink-0" />
          <p className="font-text text-[16px] leading-relaxed">
            {state.reason ??
              "Erre nem találtam szócikket a Wikipédián, és az AI-magyarázó most nem érhető el. Próbáld egy rövidebb kijelöléssel, például egy névvel vagy egy fogalommal."}
          </p>
        </div>
        {state.suggestions.length > 0 && (
          <>
            <p className="mt-5 font-head text-[13px] font-semibold">Addig ezeket már elmagyaráztam itt:</p>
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

  if (state.kind === "lookup") {
    const { wiki, live, context: c, related } = state;
    const answer = typeof live === "object" ? live : null;
    return (
      <article className="px-6 py-6" aria-live="polite">
        <Head title={wiki?.title ?? answer?.term ?? quote(state.text)} onClose={onClose} />
        {wiki && <WikiBlock wiki={wiki} />}

        {/* What it means in this story: the live explainer (Gemini), always labelled as AI text. */}
        {live === "loading" && (
          <section className="mt-5 flex items-center gap-3 rounded-lg bg-paper/60 p-3 ring-1 ring-ink/10">
            <Joey state="thinking" size={44} />
            <p className="font-text text-[16px] italic">Utánanézek, mit jelent ebben a hírben…</p>
          </section>
        )}
        {answer && <LiveAnswer answer={answer} underCard={!!wiki} />}
        {c?.title && (
          <p className="mt-5 font-head text-[13px] text-ink-soft">
            A hír: <span className="text-ink">{c.title}</span>
          </p>
        )}
        {related.length > 0 && (
          <>
            <p className="mt-4 font-head text-[13px] font-semibold">Kapcsolódó fogalmak:</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {related.map((s) => (
                <li key={s.id}>
                  <button onClick={() => onOpenTerm(s.id)} className="chip">
                    {s.term}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <BasicsLink topic={topicFor(wiki?.title, answer?.term, state.text)} />
        <AskBox about={wiki?.title ?? answer?.term ?? state.text} />
        {c && c.sources.length > 0 && <Sources label="A hírről írt:" sources={c.sources} />}
        <ReportError what={`magyarázat: ${wiki?.title ?? answer?.term ?? state.text}`} path={here()} className="mt-4" />
      </article>
    );
  }

  if (state.kind === "context") {
    const c = state.context;
    return (
      <article className="px-6 py-6" aria-live="polite">
        <Head title={quote(state.text)} onClose={onClose} />
        {c.note && (
          <section className="mt-4">
            <h4 className="font-head text-[13px] font-semibold">Mit jelent ez itt?</h4>
            <p className="mt-1 font-text text-[17px] leading-[1.55]">{c.note}</p>
          </section>
        )}
        {c.why && (
          <section className="mt-5">
            <h4 className="font-head text-[13px] font-semibold">Miért fontos?</h4>
            <p className="mt-1 font-text text-[16px] leading-[1.55]">{c.why}</p>
          </section>
        )}
        <AiLine />
        <p className="mt-5 font-head text-[13px] text-ink-soft">
          A hír: <span className="text-ink">{c.title}</span>
        </p>
        {state.suggestions.length > 0 && (
          <>
            <p className="mt-4 font-head text-[13px] font-semibold">Fogalmak ebben a hírben:</p>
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
        <AskBox about="erről a bekezdésről" />
        <Sources label="A hírről írt:" sources={c.sources} />
        <ReportError what={`magyarázat: ${c.title}`} path={here()} quote={state.text} className="mt-4" />
      </article>
    );
  }

  const e = state.explain;
  const ctx = state.context;
  return (
    <article className="px-6 py-6" aria-live="polite">
      <Head title={e.term} onClose={onClose} />
      {/* Flowing prose instead of fixed blocks: what it is, then (if known) its part in this story. */}
      <p className="mt-4 font-text text-[18px] leading-[1.55]">{e.short}</p>
      {e.inContext && (
        <p className="mt-3 font-text text-[17px] leading-[1.55]">
          <span className={LEAD}>Ebben a hírben:</span> {e.inContext}
        </p>
      )}
      {e.example && (
        <p className="mt-3 font-text text-[16px] italic leading-[1.55] text-ink/90">
          <span className={`${LEAD} not-italic`}>Például:</span> {e.example}
        </p>
      )}
      {e.ai && <AiLine />}

      {e.diagram && <Diagram d={e.diagram} />}

      {(e.storyTitle || ctx?.title) && (
        <p className="mt-5 font-head text-[13px] text-ink-soft">
          A hír: <span className="text-ink">{e.storyTitle ?? ctx?.title}</span>
        </p>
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

      <BasicsLink topic={topicFor(e.term, e.aliases?.join(" · "), e.short)} />
      <AskBox about={e.term} />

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
      <ReportError what={`magyarázat: ${e.term}`} path={here()} className="mt-3" />
    </article>
  );
}

/** A quiet link to the matching "Alapok" topic page, when the term belongs to one (see lib/topicLinks.ts). */
function BasicsLink({ topic }: { topic: TopicLink | null }) {
  if (!topic) return null;
  return (
    <p className="mt-5 flex items-start gap-1.5 font-head text-[13.5px] leading-snug" data-basics-link={topic.slug}>
      <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
      <span>
        <span className="text-ink-soft">Alapok: </span>
        <Link href={`/alapok/${topic.slug}/`} className="font-semibold underline decoration-ink/30 underline-offset-[3px] hover:bg-marker hover:decoration-ink">
          {topic.title}
        </Link>
      </span>
    </p>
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

/** The AI label: always present on AI text, but small, so it does not compete with the explanation. */
function AiLine({ live = false }: { live?: boolean }) {
  return (
    <p className="mt-3 flex items-center gap-1.5 font-head text-[12px] text-ink-soft">
      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
      {live ? "Élő AI-magyarázat, nem ellenőriztük kézzel" : "AI-magyarázat, nem ellenőriztük kézzel"}
    </p>
  );
}

/** How the one-line "part in this story" is introduced, by what was selected. */
const STORY_LEAD: Record<LiveKind, string> = {
  person: "Szerepe ebben a hírben:",
  organisation: "Szerepe ebben a hírben:",
  place: "Miért fontos itt?",
  concept: "Ebben a hírben:",
  other: "Ebben a hírben:",
};

/**
 * The Worker's answer. Under a Wikipedia card only its "part in this story" line is shown (the card already
 * says what it is). Without a card it is the note itself: a few sentences of prose, optional quick facts,
 * and an example only when the Worker found one that helps.
 */
function LiveAnswer({ answer, underCard }: { answer: LiveExplanation; underCard: boolean }) {
  if (underCard) {
    return (
      <section className="mt-5" aria-label="Ebben a hírben">
        <p className="font-text text-[17px] leading-[1.55]">
          <span className={LEAD}>{STORY_LEAD[answer.kind]}</span> {answer.inStory ?? answer.text}
        </p>
        <AiLine live />
      </section>
    );
  }
  return (
    <section className="mt-4" aria-label="Magyarázat">
      <p className="font-text text-[18px] leading-[1.55]">{answer.text}</p>
      {answer.facts && (
        <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 rounded-xl bg-paper/70 px-4 py-3 font-head text-[13px] ring-1 ring-ink/10">
          {answer.facts.map((f) => (
            <div key={f.label} className="contents">
              <dt className="text-ink-soft">{f.label}</dt>
              <dd className="font-semibold">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {answer.example && (
        <p className="mt-3 font-text text-[16px] italic leading-[1.55] text-ink/90">
          <span className={`${LEAD} not-italic`}>Például:</span> {answer.example}
        </p>
      )}
      <AiLine live />
    </section>
  );
}

function Sources({ label, sources }: { label: string; sources: { publisher: string; url: string }[] }) {
  return (
    <p className="mt-6 border-t border-ink/15 pt-3 text-[12px] text-ink-soft">
      {label}{" "}
      {sources.map((s, i) => (
        <span key={s.url}>
          {i > 0 && ", "}
          <a href={s.url} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
            {s.publisher}
          </a>
        </span>
      ))}
    </p>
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

const LEAD = "font-head text-[14px] font-bold";
const LABEL = "font-head text-[12px] font-bold uppercase tracking-[0.06em] text-ink-soft";

/**
 * Wikipedia, like following a link. People and organisations get an infobox card (photo, role, party,
 * born...; rows from Wikidata), everything else a short summary card. Always credited (CC BY-SA 4.0).
 */
function WikiBlock({ wiki }: { wiki: WikiSummary }) {
  const box = wiki.kind !== "other" && wiki.facts.length > 0;
  // A politician we have a page about: link their timeline here, before the Wikipedia link.
  const ours = wiki.kind === "person" ? personByWikiTitle(wiki.title) : undefined;
  const photo = wiki.thumbnail && (
    // eslint-disable-next-line @next/next/no-img-element -- a remote Wikimedia thumbnail on a static site
    <img
      src={wiki.thumbnail.src}
      alt={box ? wiki.title : ""}
      width={wiki.thumbnail.width}
      height={wiki.thumbnail.height}
      loading="lazy"
      referrerPolicy="no-referrer"
      className={box ? "h-28 w-[88px] shrink-0 rounded-lg object-cover ring-1 ring-ink/15" : "float-right mb-2 ml-3 h-auto max-h-28 w-20 rounded-md object-cover ring-1 ring-ink/15"}
    />
  );
  return (
    <section className="mt-4 overflow-hidden rounded-xl border-[1.5px] border-ink/20 bg-paper" aria-label={box ? "Adatlap" : "Wikipédia"}>
      {box ? (
        <div className="p-4">
          <div className="flex gap-4">
            {photo}
            <div className="min-w-0">
              <p className="font-head text-[17px] font-bold leading-tight">{wiki.title}</p>
              {wiki.description && <p className="mt-1 font-head text-[13px] leading-snug text-ink-soft">{wiki.description}</p>}
            </div>
          </div>
          <dl className="mt-3 divide-y divide-ink/10 border-y border-ink/10 font-head text-[13px]">
            {wiki.facts.map((f) => (
              <div key={f.label} className="grid grid-cols-[92px_minmax(0,1fr)] gap-3 py-1.5">
                <dt className="text-ink-soft">{f.label}</dt>
                <dd className="font-semibold">{f.value}</dd>
              </div>
            ))}
          </dl>
          <h4 className={`mt-3 ${LABEL}`}>Röviden</h4>
          <p className="mt-1 font-text text-[16px] leading-[1.5]" lang={wiki.lang}>
            {wiki.extract}
          </p>
        </div>
      ) : (
        <div className="flow-root p-4">
          {photo}
          {wiki.description && <p className="font-head text-[13px] font-semibold text-ink-soft">{wiki.description}</p>}
          <p className="mt-1 font-text text-[16px] leading-[1.5]" lang={wiki.lang}>
            {wiki.extract}
          </p>
        </div>
      )}
      {ours && (
        <Link
          href={`/politikusok/${ours.slug}/`}
          data-person-link={ours.slug}
          className="block border-t border-ink/10 bg-note px-4 py-2 font-head text-[13.5px] font-bold underline underline-offset-[3px] hover:bg-marker"
        >
          {ours.name} életútja időrendben, forrásokkal (Politikusok)
        </Link>
      )}
      <div className="border-t border-ink/10 bg-mist/40 px-4 py-2">
        <a href={wiki.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-head text-[13px] font-bold underline underline-offset-[3px] hover:text-ink-soft">
          Wikipédia{wiki.lang === "en" ? " (angol)" : ""}: {wiki.title}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </a>
        <p className="mt-0.5 text-[11.5px] text-ink-soft">
          Szöveg: a Wikipédia szerkesztői,{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.hu" target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
            CC BY-SA 4.0
          </a>
          , rövidítve{box ? "; adatok: Wikidata (CC0)" : ""}.
        </p>
      </div>
    </section>
  );
}

/** "Kérdezz erről…": a preview of follow-up questions. Nothing typed here is sent anywhere yet. */
function AskBox({ about }: { about: string }) {
  const id = useId();
  const [asked, setAsked] = useState(false);
  return (
    <form
      className="mt-6 rounded-xl border-[1.5px] border-dashed border-ink/35 p-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        setAsked(true);
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="font-head text-[13px] font-semibold">
          Kérdezz erről…
        </label>
        <span className="rounded-full bg-ink px-2 py-0.5 font-head text-[11px] font-bold uppercase tracking-wide text-paper">Hamarosan</span>
      </div>
      <div className="mt-2 flex gap-2">
        <input
          id={id}
          type="text"
          maxLength={200}
          autoComplete="off"
          placeholder={`Mit kérdeznél? (${about.length > 30 ? about.slice(0, 28) + "…" : about})`}
          onChange={() => setAsked(false)}
          className="min-w-0 flex-1 rounded-lg border-[1.5px] border-ink/30 bg-paper px-3 py-2 font-text text-[16px] placeholder:text-ink-soft/70 focus:border-ink"
        />
        <button type="submit" aria-label="Kérdés elküldése (bemutató)" className="shrink-0 rounded-lg border-[1.5px] border-ink bg-paper px-3 hover:bg-mist">
          <Send className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <p className="mt-2 text-[12px] leading-snug text-ink-soft" role={asked ? "status" : undefined}>
        {asked
          ? "Ez még csak bemutató: a kérdezés hamarosan érkezik. A kérdésedet nem küldtük el sehova."
          : "Bemutató: a kérdezés még készül, ezért a beírt szöveg nem megy el sehova."}
      </p>
    </form>
  );
}
