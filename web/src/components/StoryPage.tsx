"use client";

import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, BookOpen, MessageCircleQuestion, Sparkles } from "lucide-react";
import { topicsForTerms } from "@/lib/topicLinks";
import { aiTermId, markAiTerms, readMinutes, type FeedStory, type Outlet, type Segment, type StoryAi } from "@/lib/types";
import { Coverage } from "./Coverage";
import { Joey3D } from "./Joey3D";
import type { JoeyState } from "./Joey";
import { ReportError } from "./ReportError";
import { linkNames } from "./PeopleText";
import { StoryTools } from "./StoryTools";
import type { RelatedStory } from "@/lib/related";

type Props = {
  story: FeedStory;
  ai: StoryAi;
  outlets: Outlet[];
  failed: string[];
  outletName: (id: string) => string;
  when: (iso: string) => string;
  renderSegs: (segs: Segment[]) => ReactNode;
  onOpenTerm: (id: string, el: Element) => void;
  /** Opens the paragraph's note, when the write-up has one. */
  onParagraph: (i: number) => void;
  mood: JoeyState;
  narrow: boolean;
  related: RelatedStory[];
};

const genFmt = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Budapest" });

const dayFmt = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric", timeZone: "Europe/Budapest" });

const H = "font-head text-[20px] font-extrabold tracking-[-0.015em]";

/**
 * One written-out story on its own page (/hir/<id>/): headline, lede, "Amit tudunk" (the facts the outlets share,
 * with the key terms marked), "Ki mit ír" (what each outlet adds, attributed, side by side), a table of contents,
 * the separate "Háttér" section with where each sentence came from, "Miért fontos?", the terms, every source
 * with a link, and an error-report link.
 */
export function StoryPage({ story, ai, outlets, failed, outletName, when, renderSegs, onOpenTerm, onParagraph, mood, narrow, related }: Props) {
  const used = new Set<number>();
  const paras = ai.body.map((p) => markAiTerms(p, story.id, ai.terms, used));
  // Politicians' names link to their page, once per story, at the first mention (lede, then body, then the rest).
  const seenNames = new Set<string>();
  const withNames = (segs: Segment[]) =>
    segs.map((s, k) => (s.kind === "text" ? <Fragment key={k}>{linkNames(s.text, seenNames)}</Fragment> : <Fragment key={k}>{renderSegs([s])}</Fragment>));
  const minutes = readMinutes(ai);
  const anchor = (i: number) => `${story.id}-r${i}`;
  const views = ai.views ?? [];
  // v5+ separates shared facts from what single outlets write. When the lede holds every shared fact, there is no body
  // and so no "Amit tudunk" heading over nothing.
  const split = ai.v >= 5 && ai.body.length > 0;
  const sections = {
    known: `${story.id}-amit-tudunk`,
    views: `${story.id}-ki-mit-ir`,
    background: `${story.id}-hatter`,
  };
  const toc = [
    ...(split ? [{ h: "Amit tudunk", href: sections.known, sub: false }] : []),
    ...(ai.subheads ?? []).map((h, i) => ({ h, href: anchor(i), sub: split })).filter((x) => x.h),
    ...(views.length ? [{ h: "Ki mit ír", href: sections.views, sub: false }] : []),
    ...(ai.background?.length ? [{ h: "Háttér", href: sections.background, sub: false }] : []),
  ];
  const reportOf = (url: string) => story.reports.find((r) => r.url === url);
  const group = outlets.filter((o) => o.group === story.group);
  const path = `/hir/${story.id}/`;
  const basics = topicsForTerms(ai.terms.map((t) => t.term));

  return (
    <article id={story.id} data-story={story.id} className="pb-14 pt-2">
      <Link href="/" className="inline-flex items-center gap-1.5 font-head text-[14px] font-semibold underline underline-offset-[3px] hover:bg-marker">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Vissza a hírekhez
      </Link>
      <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 font-head text-[13px] text-ink-soft">
        <span className="font-semibold text-ink">{ai.category}</span>
        <span aria-hidden>/</span>
        <time dateTime={story.latest}>{when(story.latest)}</time>
        <span aria-hidden>/</span>
        <span data-reading-time>{minutes} perc olvasás</span>
      </p>
      <h1 className="mt-2 max-w-[28ch] font-head text-[32px] font-extrabold leading-[1.08] tracking-[-0.03em] sm:text-[44px]">{ai.headline}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-head text-[13px] text-ink-soft">
        <Coverage outlets={group} reported={story.reports.map((r) => r.outlet)} failed={failed} />
        <span>
          {story.reports.length} forrás alapján{story.group !== "hu" && " (angol nyelvű források)"}
        </span>
      </div>
      <p className="mt-5 max-w-[60ch] font-text text-[21px] leading-[1.45]">
        {linkNames(ai.lede, seenNames)}
      </p>

      <StoryTools title={ai.headline} text={[ai.lede, ...ai.body].join("\n")} />

      {/* Joey beside the text: he is the one who explains what you select. */}
      <div className="mt-6 flex max-w-[64ch] items-center gap-3 rounded-2xl bg-mist/50 p-3 pr-5">
        <Joey3D state={mood} fallbackSize={narrow ? 56 : 64} className="joey-disc h-[72px] w-[72px] shrink-0 rounded-full" label="Joey, a Politika360 kabalája" />
        <p className="font-text text-[16px] leading-snug">
          Ha valamit nem értesz, <span className="hero-mark">jelöld ki</span>, és elmagyarázom. A kiemelt szavakra koppintva is.
        </p>
      </div>

      {toc.length > 1 && (
        <nav aria-label="Tartalom" className="mt-7 max-w-[64ch] border-l-2 border-ink pl-4">
          <p className={H}>Tartalom</p>
          <ol className="mt-2 space-y-1 font-head text-[15px]">
            {toc.map(({ h, href, sub }) => (
              <li key={href} className={sub ? "pl-4" : ""}>
                <a href={`#${href}`} className="underline decoration-ink/30 underline-offset-[3px] hover:bg-marker hover:decoration-ink">
                  {h}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      {split && (
        <h2 id={sections.known} className="mt-9 max-w-[64ch] scroll-mt-20 font-head text-[26px] font-extrabold tracking-[-0.02em]">
          Amit tudunk
          <span className="mt-1 block font-head text-[13px] font-normal tracking-normal text-ink-soft">
            Amit több lap egybehangzóan ír, vagy amit a hivatalos forrás közöl.
          </span>
        </h2>
      )}
      <div className={`${split ? "mt-4" : "mt-6"} max-w-[64ch] space-y-4 font-text text-[19px] leading-[1.62]`}>
        {paras.map((segs, i) => (
          <Fragment key={i}>
            {i > 0 && ai.subheads?.[i] && (
              <h3 id={anchor(i)} className="!mt-8 scroll-mt-20 font-head text-[20px] font-bold leading-tight tracking-[-0.01em]">
                {ai.subheads[i]}
              </h3>
            )}
            <p data-para={i}>
              {withNames(segs)}
              {ai.notes?.[i]?.trim() && (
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

      {views.length > 0 && (
        <section aria-labelledby={sections.views} data-views className="mt-10 border-t-2 border-ink pt-6">
          <h2 id={sections.views} className="scroll-mt-20 font-head text-[26px] font-extrabold tracking-[-0.02em]">
            Ki mit ír
          </h2>
          <p className="mt-1 max-w-[64ch] font-text text-[17px] leading-snug text-ink-soft">
            {ai.framing === "differ"
              ? "A lapok eltérően írják le a történetet. Mindegyik változat a lap nevével szerepel, egymás mellett; egyiket sem vesszük át."
              : "Amit egy-egy lap a közös tényeken túl ír, a lap nevével."}{" "}
            A figyelt {group.length} lap közül {story.reports.length} írt róla:{" "}
            {story.reports.map((r) => outletName(r.outlet)).join(", ")}.
          </p>
          <ul className={`mt-5 grid gap-4 ${views.length > 1 ? "md:grid-cols-2" : "max-w-[64ch]"}`}>
            {views.map((v) => {
              const r = reportOf(v.url);
              return (
                <li key={v.url} data-view={v.outlet} className="flex flex-col rounded-xl border-[1.5px] border-ink p-4">
                  <p className="font-head text-[16px] font-extrabold">{outletName(v.outlet)}</p>
                  {(v.author ?? r?.author) && <p className="font-head text-[13px] text-ink-soft">Szerző: {v.author ?? r?.author}</p>}
                  <ul className="mt-2.5 flex-1 space-y-2 font-text text-[17px] leading-[1.5]">
                    {v.sentences.map((t, k) => (
                      <li key={k}>
                        {linkNames(t, seenNames)}
                      </li>
                    ))}
                  </ul>
                  <a
                    href={v.url}
                    target="_blank"
                    rel="noopener"
                    className="mt-3 inline-flex items-start gap-1 font-head text-[13.5px] font-semibold underline underline-offset-[3px] hover:bg-marker"
                  >
                    <span>Az eredeti cikk: {v.title}</span>
                    <ArrowUpRight className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {ai.why && (
        <section aria-labelledby={`${story.id}-why`} className="mt-8 max-w-[64ch] rounded-xl border-[1.5px] border-ink p-4">
          <h2 id={`${story.id}-why`} className="font-head text-[14px] font-bold">
            Miért fontos?
          </h2>
          <p className="mt-1 font-text text-[17px] leading-snug">{ai.why}</p>
        </section>
      )}

      {ai.background && ai.background.length > 0 && (
        <section aria-labelledby={sections.background} data-background className="mt-8 max-w-[64ch] border-t-2 border-ink pt-5">
          <h2 id={sections.background} className={`${H} scroll-mt-20`}>
            Háttér
          </h2>
          <p className="mt-1 font-head text-[13px] text-ink-soft">Nem a hírből: általános tudnivalók, mindegyik mellett a forrása.</p>
          <ul className="mt-3 space-y-3 font-text text-[17px] leading-[1.55]">
            {ai.background.map((b, k) => (
              <li key={k}>
                {linkNames(b.text, seenNames)}{" "}
                <span className="whitespace-nowrap font-head text-[12.5px] text-ink-soft">
                  (
                  {b.kind === "wikipedia" && b.url ? (
                    <a href={b.url} target="_blank" rel="noopener" className="underline underline-offset-2 hover:text-ink">
                      Wikipédia: {b.title}
                    </a>
                  ) : b.explainId ? (
                    <button type="button" className="underline underline-offset-2 hover:text-ink" onClick={(e) => onOpenTerm(b.explainId!, e.currentTarget)}>
                      Politika360-magyarázat: {b.title}
                    </button>
                  ) : (
                    <span>{b.title}</span>
                  )}
                  )
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ai.terms.length > 0 && (
        <section className="mt-8 max-w-[64ch]">
          <h2 className={H}>Fogalmak ebben a hírben</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {ai.terms.map((t, n) => (
              <li key={t.term}>
                <button type="button" className="chip" data-term-chip={aiTermId(story.id, n)} onClick={(e) => onOpenTerm(aiTermId(story.id, n), e.currentTarget)}>
                  {t.term}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {basics.length > 0 && (
        <nav aria-label="Alapok ehhez a hírhez" data-basics className="mt-6 max-w-[64ch] space-y-1.5 font-head text-[14px] leading-snug">
          {basics.map((t) => (
            <p key={t.slug} className="flex items-start gap-1.5">
              <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" aria-hidden />
              <span>
                <span className="text-ink-soft">Alapok: </span>
                <Link href={`/alapok/${t.slug}/`} className="font-semibold underline decoration-ink/30 underline-offset-[3px] hover:bg-marker hover:decoration-ink">
                  {t.title}
                </Link>
              </span>
            </p>
          ))}
        </nav>
      )}

      <section aria-labelledby={`${story.id}-forrasok`} className="mt-8 max-w-[64ch] border-t-2 border-ink pt-5">
        <h2 id={`${story.id}-forrasok`} className={H}>
          Források
        </h2>
        <ul className="mt-3 space-y-2.5" data-sources>
          {story.reports.map((r) => (
            <li key={r.url} className="font-text text-[17px] leading-snug">
              <span className="font-head text-[14px] font-bold">{outletName(r.outlet)}</span>
              {r.author && <span className="font-head text-[13px] text-ink-soft"> · {r.author}</span>}
              <span className="font-head text-[13px] text-ink-soft"> · {when(r.published)}</span>
              <br />
              <a href={r.url} target="_blank" rel="noopener" className="underline underline-offset-[3px] hover:bg-marker">
                {r.title}
              </a>
            </li>
          ))}
        </ul>
      </section>

      {related.length > 0 && (
        <nav aria-labelledby={`${story.id}-kapcsolodo`} data-related className="mt-10 max-w-[64ch] border-t-2 border-ink pt-5">
          <h2 id={`${story.id}-kapcsolodo`} className={H}>
            Kapcsolódó hírek
          </h2>
          <ul className="mt-2">
            {related.map((r) => (
              <li key={r.id} className="border-b border-ink/15 py-3 last:border-b-0">
                <Link href={`/hir/${r.id}/`} className="font-head text-[18px] font-bold leading-snug decoration-2 underline-offset-[4px] hover:underline">
                  {r.headline}
                </Link>
                <time dateTime={r.latest} className="mt-0.5 block font-head text-[13px] text-ink-soft">
                  {dayFmt.format(new Date(r.latest))}
                </time>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <footer className="mt-8 max-w-[64ch] space-y-3 border-t border-ink/15 pt-4 font-head text-[13px] text-ink-soft">
        <p className="flex items-start gap-1.5 text-[12.5px] leading-snug">
          <Sparkles className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
          <span>
            AI írta a fenti források címei és bevezetői alapján, saját szavaival ({ai.model}, {genFmt.format(new Date(ai.generatedAt))}).
            {ai.check &&
              ` Minden mondatát összevetettük a forrásokkal${ai.check.dropped > 0 ? `; ${ai.check.dropped} mondatot kivettünk, mert a források nem támasztották alá` : ""}.`}{" "}
            Tévedhet: a részletekért olvasd az eredeti cikkeket.{" "}
            <Link href="/hogyan-dolgozunk/" className="underline underline-offset-2 hover:text-ink">
              Hogyan dolgozunk?
            </Link>
          </span>
        </p>
        <ReportError what={`hír: ${ai.headline}`} path={path} />
      </footer>
    </article>
  );
}
