"use client";

import { Fragment, useId, useState, type ReactNode } from "react";
import { ChevronDown, MessageCircleQuestion, Sparkles } from "lucide-react";
import { aiTermId, markAiTerms, type FeedStory, type Outlet, type Segment, type StoryAi } from "@/lib/types";
import { Coverage } from "./Coverage";

type Props = {
  story: FeedStory;
  ai: StoryAi;
  outlets: Outlet[];
  failed: string[];
  outletName: (id: string) => string;
  when: (iso: string) => string;
  renderSegs: (segs: Segment[]) => ReactNode;
  onOpenTerm: (id: string, el: Element) => void;
  /** Opens the paragraph's pre-written note ("Mit jelent ez itt?"). */
  onParagraph: (i: number) => void;
};

const genFmt = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" });

/**
 * A story written out by the pipeline: neutral headline, lede, paragraphs with the key terms
 * highlighted, "Miért fontos?", and the sources it is based on. Always labelled as AI-written.
 */
export function StoryArticle({ story, ai, outlets, failed, outletName, when, renderSegs, onOpenTerm, onParagraph }: Props) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  const used = new Set<number>();
  // Mark every paragraph (so terms in hidden paragraphs are still counted once), then show the visible ones.
  const paras = ai.body.map((p) => markAiTerms(p, story.id, ai.terms, used));
  const shown = open ? paras : paras.slice(0, 1);
  const group = outlets.filter((o) => o.group === story.group);
  const words = [ai.lede, ...ai.body].join(" ").split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 200));
  const foreign = story.group !== "hu";

  return (
    <article id={story.id} data-story={story.id} className="scroll-mt-24 border-t border-ink/12 py-10 first:border-t-0 first:pt-2">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-head text-[13px] text-ink-soft">
        <span className="font-semibold text-ink">{ai.category}</span>
        <span aria-hidden>/</span>
        <time dateTime={story.latest}>{when(story.latest)}</time>
        <span aria-hidden>/</span>
        <span data-reading-time>{minutes} perc olvasás</span>
      </p>
      <h3 className="mt-2 max-w-[30ch] font-head text-[28px] font-extrabold leading-[1.1] tracking-[-0.025em] sm:text-[32px]">
        {ai.headline}
      </h3>
      {/* Who reported it, right under the headline: the write-up is only as good as these sources. */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-head text-[13px] text-ink-soft">
        <Coverage outlets={group} reported={story.reports.map((r) => r.outlet)} failed={failed} />
        <span>
          {story.reports.length} forrás alapján:{" "}
          {story.reports.map((r, k) => (
            <span key={r.url}>
              {k > 0 && ", "}
              <a href={r.url} target="_blank" rel="noopener" title={r.title} className="font-semibold text-ink underline underline-offset-[3px] hover:bg-marker">
                {outletName(r.outlet)}
              </a>
            </span>
          ))}
          {foreign && <span> (angol nyelvű forrás)</span>}
        </span>
      </div>
      <p className="mt-4 max-w-[62ch] font-text text-[20px] leading-[1.48]">{ai.lede}</p>

      <div id={bodyId} className="mt-4 max-w-[64ch] space-y-4 font-text text-[18px] leading-[1.62]">
        {shown.map((segs, i) => (
          <Fragment key={i}>
          {i > 0 && ai.subheads?.[i] && (
            <h4 className="!mt-8 font-head text-[20px] font-bold leading-tight tracking-[-0.01em]">{ai.subheads[i]}</h4>
          )}
          <p data-para={i}>
            {renderSegs(segs)}
            {ai.notes[i] && (
              <button
                type="button"
                onClick={() => onParagraph(i)}
                aria-label={`Mit jelent ez itt? (${i + 1}. bekezdés)`}
                title="Mit jelent ez itt?"
                className="para-note ml-1.5 inline-flex translate-y-[3px] items-center rounded-full p-0.5 text-ink-soft hover:bg-mist hover:text-ink"
              >
                <MessageCircleQuestion className="h-[18px] w-[18px]" aria-hidden />
              </button>
            )}
          </p>
          </Fragment>
        ))}
      </div>
      {paras.length > 1 && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((v) => !v)}
          className="mt-3 inline-flex items-center gap-1 font-head text-[14px] font-bold underline underline-offset-[3px] hover:bg-marker"
        >
          {open ? "Kevesebb" : `Olvasd végig (${minutes} perc)`}
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
      )}

      <div className="mt-6 grid max-w-[64ch] gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {ai.why && (
          <section className="rounded-xl border-[1.5px] border-ink p-4">
            <h4 className="font-head text-[13px] font-bold">Miért fontos?</h4>
            <p className="mt-1 font-text text-[16px] leading-snug">{ai.why}</p>
          </section>
        )}
        <section className={`rounded-xl bg-mist/50 p-4 ${ai.why ? "" : "sm:col-span-2"}`}>
          <h4 className="font-head text-[13px] font-bold">Fogalmak ebben a hírben</h4>
          <ul className="mt-2 flex flex-wrap gap-2">
            {ai.terms.map((t, n) => (
              <li key={t.term}>
                <button type="button" className="chip" data-term-chip={aiTermId(story.id, n)} onClick={(e) => onOpenTerm(aiTermId(story.id, n), e.currentTarget)}>
                  {t.term}
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <footer className="mt-5 max-w-[64ch] font-head text-[13px] text-ink-soft">
        <p className="flex items-start gap-1.5 text-[12px] leading-snug">
          <Sparkles className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>
            AI írta a források címei és bevezetői alapján, saját szavaival ({ai.model}, {genFmt.format(new Date(ai.generatedAt))}).
            Tévedhet: a részletekért olvasd az eredeti cikkeket.
          </span>
        </p>
      </footer>
    </article>
  );
}
